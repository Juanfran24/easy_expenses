import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  orderBy,
  query,
  QueryConstraint,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { database } from "../../../database";
import { isSafeAmountMinor } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import { dateKeyInTimeZone, toOptionalDate } from "../../../utils";
import type { Bill } from "../../../models/Bill";
import { BillOccurrence, BillOccurrenceStatus } from "../../../models/BillOccurrence";
import { summarizeStopRepeating, type DueChoice } from "../../../features/bills/billCancellation";
import { cycleAfterEdit } from "../../../features/recurrence/continueRecurrence";
import type { RecurrenceEditScope } from "../../../features/recurrence/recurrenceEngine";
import {
  assertSingleLinkedTransaction,
  assertValidBillOccurrenceStatusTransition,
} from "../../../features/bills/billInvariants";
import { billFromFirestore } from "../converters/bill";
import { billOccurrenceFromFirestore } from "../converters/billOccurrence";
import { confirmWrite, listFromServer } from "../documentAccess";

export interface NewBillOccurrenceInput {
  billId: string;
  dueAt: Date;
  amountMinor: number;
  notificationIds?: string[];
}

// paidAt/paidFromAccountId/linkedTransactionId aceptan `null` explícito para
// retirar el campo (vía `deleteField()`) al deshacer un pago — mismo patrón
// que accountId/categoryId en TransactionUpdateInput. Omitir un campo
// conserva su valor actual (`stripUndefined`).
export interface BillOccurrenceUpdateInput {
  dueAt?: Date;
  amountMinor?: number;
  status?: BillOccurrenceStatus;
  paidAt?: Date | null;
  paidFromAccountId?: string | null;
  linkedTransactionId?: string | null;
  notificationIds?: string[];
  /** La repetición con la que queda el pago: al cambiar `dueAt` dice qué fecha de la serie ocupa la cuota. */
  series?: Pick<Bill, "recurrence" | "timezone">;
}

// Fecha que la serie le dio a una cuota movida de día, como en los espacios compartidos.
// Sin ella, la materialización volvería a crear esa fecha.
export type SeriesBillOccurrence = BillOccurrence & { cycleDueAt?: Date };
const occurrenceFromFirestore: typeof billOccurrenceFromFirestore = (snapshot): SeriesBillOccurrence => ({
  ...billOccurrenceFromFirestore(snapshot),
  cycleDueAt: toOptionalDate(snapshot.data().cycleDueAt) ?? undefined,
});

const NULLABLE_FIELDS = ["paidAt", "paidFromAccountId", "linkedTransactionId"] as const;

const assertSafeAmount = (amountMinor: number | undefined) => {
  if (amountMinor !== undefined && !isSafeAmountMinor(amountMinor)) {
    throw new Error(`Monto inválido: ${amountMinor}. Debe ser un entero mayor que cero.`);
  }
};

// `billId` filtra el historial de una obligación puntual (S-06.3/S-06.4);
// sin él trae todas las ocurrencias del espacio, ordenadas por vencimiento
// (agrupar por vencidas/próximas/futuras/pagadas/omitidas es trabajo de
// pantalla, S-06.3, no de este repositorio).
export const listBillOccurrences = async (
  spaceId: string,
  billId?: string
): Promise<SeriesBillOccurrence[]> => {
  const constraints: QueryConstraint[] = [];
  if (billId) constraints.push(where("billId", "==", billId));
  constraints.push(orderBy("dueAt", "asc"));

  const q = query(
    collection(database, "spaces", spaceId, "billOccurrences"),
    ...constraints
  );
  return listFromServer(q, occurrenceFromFirestore);
};

export const getBillOccurrence = async (
  spaceId: string,
  occurrenceId: string
): Promise<BillOccurrence> => {
  const snapshot = await getDoc(
    doc(database, "spaces", spaceId, "billOccurrences", occurrenceId)
  );
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia no encontrada: ${occurrenceId}`);
  }
  return billOccurrenceFromFirestore(snapshot);
};

// Toda ocurrencia nace "scheduled" (plan §8.3: los otros dos estados solo
// se alcanzan actualizando). Sin `createdBy`: BillOccurrence no atribuye a
// un usuario (ver models/BillOccurrence.ts).
export const createBillOccurrence = async (
  spaceId: string,
  input: NewBillOccurrenceInput
): Promise<BillOccurrence> => {
  assertSafeAmount(input.amountMinor);

  const now = new Date();
  const payload = stripUndefined({
    ...input,
    status: "scheduled" as BillOccurrenceStatus,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2 as const,
  });

  const docRef = await confirmWrite(
    addDoc(collection(database, "spaces", spaceId, "billOccurrences"), payload)
  );
  return { id: docRef.id, ...payload } as BillOccurrence;
};

// Crea las cuotas de la serie de `Bill.recurrence` con id determinista (plan
// §8.4). `plan` recibe la obligación leída en la transacción: si otra
// operación acaba de quitar la repetición, la regla que el llamador tenía en
// memoria no vuelve a crear cuotas. Una que ya existe, aunque esté omitida o
// pagada, no se reescribe.
export const createMissingBillOccurrences = async (
  spaceId: string,
  billId: string,
  plan: (bill: Bill) => (NewBillOccurrenceInput & { id: string })[]
): Promise<BillOccurrence[]> => {
  const billRef = doc(database, "spaces", spaceId, "bills", billId);

  return runTransaction(database, async (tx) => {
    const billSnapshot = await tx.get(billRef);
    if (!billSnapshot.exists()) return [];
    const bill = billFromFirestore(billSnapshot);
    if (!bill.active || !bill.recurrence) return [];

    const planned = await Promise.all(plan(bill).map(async ({ id, ...input }) => {
      const ref = doc(database, "spaces", spaceId, "billOccurrences", id);
      return { ref, input, exists: (await tx.get(ref)).exists() };
    }));
    const missing = planned.filter(({ exists }) => !exists);
    if (missing.length === 0) return [];

    const now = new Date();
    // Obliga a reintentar a un stopRepeatingBill que listó las cuotas antes de crear estas.
    tx.update(billRef, { updatedAt: now });
    return missing.map(({ ref, input }) => {
      assertSafeAmount(input.amountMinor);
      const payload = stripUndefined({
        ...input,
        status: "scheduled" as BillOccurrenceStatus,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 2 as const,
      });
      tx.set(ref, payload);
      return { id: ref.id, ...payload } as BillOccurrence;
    });
  });
};

// Deja la máquina de estados (plan §8.3) y la invariante de vínculo único
// (plan §9.1: "un BillOccurrence pagado solo puede tener una transacción
// vinculada") aplicadas en la frontera de escritura. El batch atómico real
// de "Marcar pagado" (crear la transacción de gasto + esta actualización +
// cancelar notificación, todo o nada) es S-06.5 — esta función es la
// primitiva que ese batch va a usar para el lado de la ocurrencia.
export const updateBillOccurrence = async (
  spaceId: string,
  occurrenceId: string,
  { series, ...patch }: BillOccurrenceUpdateInput
): Promise<{ id: string }> => {
  assertSafeAmount(patch.amountMinor);

  const occurrenceRef = doc(database, "spaces", spaceId, "billOccurrences", occurrenceId);
  const snapshot = await getDoc(occurrenceRef);
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia no encontrada: ${occurrenceId}`);
  }
  const existing: SeriesBillOccurrence = occurrenceFromFirestore(snapshot);

  if (patch.status !== undefined) {
    assertValidBillOccurrenceStatusTransition(existing.status, patch.status);
  }
  if (patch.linkedTransactionId) {
    assertSingleLinkedTransaction(existing);
  }

  const payload: Record<string, unknown> = stripUndefined({
    ...patch,
    updatedAt: new Date(),
  });
  NULLABLE_FIELDS.forEach((field) => {
    if (patch[field] === null) {
      payload[field] = deleteField();
    }
  });

  if (patch.dueAt && series?.recurrence) {
    const { recurrence, timezone } = series;
    const cycle = cycleAfterEdit(existing.cycleDueAt ?? existing.dueAt, patch.dueAt, recurrence, timezone);
    if (existing.cycleDueAt || dateKeyInTimeZone(cycle, timezone) !== dateKeyInTimeZone(patch.dueAt, timezone)) {
      payload.cycleDueAt = cycle;
    }
  }

  await confirmWrite(updateDoc(occurrenceRef, payload));
  return { id: occurrenceId };
};

const skippedFields = (now: Date) => ({
  status: "skipped" as BillOccurrenceStatus,
  updatedAt: now,
});

// Solo Personal: en un espacio compartido escribe `manageHouseholdBill`.
// Devuelve la cuota omitida, para cancelar sus avisos después de confirmar
// el cambio.
export const skipBillOccurrence = async (
  spaceId: string,
  occurrenceId: string
): Promise<BillOccurrence[]> => {
  const occurrenceRef = doc(database, "spaces", spaceId, "billOccurrences", occurrenceId);

  return runTransaction(database, async (tx) => {
    const snapshot = await tx.get(occurrenceRef);
    if (!snapshot.exists()) {
      throw new Error(`Ocurrencia no encontrada: ${occurrenceId}`);
    }
    const existing = billOccurrenceFromFirestore(snapshot);
    assertValidBillOccurrenceStatusTransition(existing.status, "skipped");
    tx.update(occurrenceRef, skippedFields(new Date()));
    return [existing];
  });
};

// Solo Personal. Quita cuotas que nadie pagó ni omitió: si la repetición
// vuelve, se crean otra vez. Una que cambió mientras tanto se deja como está.
export const removeScheduledBillOccurrences = async (
  spaceId: string,
  occurrenceIds: string[]
): Promise<BillOccurrence[]> =>
  runTransaction(database, async (tx) => {
    const snapshots = await Promise.all(occurrenceIds.map((id) =>
      tx.get(doc(database, "spaces", spaceId, "billOccurrences", id))));
    const removed = snapshots.flatMap((snapshot) => snapshot.exists() ? [billOccurrenceFromFirestore(snapshot)] : [])
      .filter(({ status }) => status === "scheduled");
    removed.forEach(({ id }) => tx.delete(doc(database, "spaces", spaceId, "billOccurrences", id)));
    return removed;
  });

// Solo Personal, igual que `skipBillOccurrence`. Quita la repetición y las
// cuotas posteriores a hoy en una sola operación; repetirla no cambia nada más.
// Se borran, sin marcarlas como omitidas, para que vuelvan si el pago se repite
// otra vez. Lo que vence hoy o antes se omite solo si la persona lo eligió.
// `edited` llega del formulario: esa cuota acaba de guardarse y se conserva,
// y `onlyFuture` conserva además la próxima, como en un espacio compartido.
export const stopRepeatingBill = async (
  spaceId: string,
  billId: string,
  dueChoice: DueChoice,
  edited?: { occurrenceId: string; scope: RecurrenceEditScope }
): Promise<BillOccurrence[]> => {
  const billRef = doc(database, "spaces", spaceId, "bills", billId);

  return runTransaction(database, async (tx) => {
    const billSnapshot = await tx.get(billRef);
    if (!billSnapshot.exists()) {
      throw new Error(`Obligación no encontrada: ${billId}`);
    }
    const bill = billFromFirestore(billSnapshot);
    // Después de leer la obligación, y nunca de la caché: una lista vieja dejaría cuotas vivas.
    // Sin `listFromServer`, que se salta lo ilegible: aquí debe fallar.
    const listed = await getDocsFromServer(query(
      collection(database, "spaces", spaceId, "billOccurrences"), where("billId", "==", billId)
    ));
    const now = new Date();
    const { upcoming, due } = summarizeStopRepeating(
      bill,
      listed.docs.map(billOccurrenceFromFirestore).filter(({ id }) => id !== edited?.occurrenceId),
      now,
      bill.timezone
    );
    const future = edited?.scope === "onlyFuture" ? upcoming.slice(1) : upcoming;
    const omitted = dueChoice === "skip" ? due : [];

    tx.update(billRef, { recurrence: null, updatedAt: now });
    omitted.forEach(({ id }) =>
      tx.update(doc(database, "spaces", spaceId, "billOccurrences", id), skippedFields(now))
    );
    future.forEach(({ id }) => tx.delete(doc(database, "spaces", spaceId, "billOccurrences", id)));
    return [...omitted, ...future];
  });
};
