import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  QueryConstraint,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { database } from "../../../database";
import { isSafeAmountMinor } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import { BillOccurrence, BillOccurrenceStatus } from "../../../models/BillOccurrence";
import {
  assertSingleLinkedTransaction,
  assertValidBillOccurrenceStatusTransition,
} from "../../../features/bills/billInvariants";
import { billOccurrenceFromFirestore } from "../converters/billOccurrence";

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
}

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
): Promise<BillOccurrence[]> => {
  const constraints: QueryConstraint[] = [];
  if (billId) constraints.push(where("billId", "==", billId));
  constraints.push(orderBy("dueAt", "asc"));

  const q = query(
    collection(database, "spaces", spaceId, "billOccurrences"),
    ...constraints
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(billOccurrenceFromFirestore);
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

  const docRef = await addDoc(
    collection(database, "spaces", spaceId, "billOccurrences"),
    payload
  );
  return { id: docRef.id, ...payload } as BillOccurrence;
};

// Variante con id determinista (plan §8.4: "identificadores deterministas
// por regla y fecha para no duplicar") — la usa
// features/recurrence/materializeBillOccurrences.ts (S-07.1) al generar la
// serie de `Bill.recurrence`. `setDoc` (no `addDoc`): si el documento ya
// existe con ese id (otra materialización concurrente lo creó primero),
// sobrescribe con el mismo contenido en vez de fallar — inofensivo porque
// el contenido es determinista para el mismo bill+fecha. La primera
// ocurrencia de una obligación (creada a mano en CreateBillV2) sigue usando
// `createBillOccurrence` con id aleatorio; solo las que genera el motor de
// recurrencia usan esta variante.
export const createBillOccurrenceWithId = async (
  spaceId: string,
  occurrenceId: string,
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

  await setDoc(doc(database, "spaces", spaceId, "billOccurrences", occurrenceId), payload);
  return { id: occurrenceId, ...payload } as BillOccurrence;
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
  patch: BillOccurrenceUpdateInput
): Promise<{ id: string }> => {
  assertSafeAmount(patch.amountMinor);

  const occurrenceRef = doc(database, "spaces", spaceId, "billOccurrences", occurrenceId);
  const snapshot = await getDoc(occurrenceRef);
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia no encontrada: ${occurrenceId}`);
  }
  const existing = billOccurrenceFromFirestore(snapshot);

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

  await updateDoc(occurrenceRef, payload);
  return { id: occurrenceId };
};
