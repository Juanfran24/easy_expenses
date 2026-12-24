import { collection, deleteField, doc, getDoc, serverTimestamp, waitForPendingWrites, writeBatch } from "firebase/firestore";
import { database } from "../../../database";
import { stripUndefined } from "../../../services/helpers";
import { UNASSIGNED_ACCOUNT_ID } from "../../../models/Account";
import {
  assertSingleLinkedTransaction,
  assertValidBillOccurrenceStatusTransition,
} from "../../../features/bills/billInvariants";
import {
  TransactionCandidate,
  assertValidStatusTransition,
  validateTransactionInvariants,
} from "../../../features/transactions/transactionInvariants";
import { billOccurrenceFromFirestore } from "../converters/billOccurrence";
import { financeTransactionFromFirestore } from "../converters/financeTransaction";
import { confirmWrite } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getBill } from "./billsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";
import { reconcileBillOccurrenceNotifications } from "../../../features/notifications/billOccurrenceNotifications";

export interface PayBillOccurrenceInput {
  occurrenceId: string;
  // Sin selector de cuenta en la UI (S-06.5, anexo §8.5: la acción vive en
  // BillCard, no abre un formulario): por defecto se paga desde la cuenta
  // prevista del Bill (`defaultAccountId`, ya elegida explícitamente al
  // crear/editar la obligación) y, si esta es opcional y no se fijó, desde
  // "Sin asignar" (ADR-0004, existe en todo espacio). `accountId` permite
  // overridearlo si algún caller futuro sí ofrece elegir.
  accountId?: string;
  paidAt?: Date;
}

// Reintentar no lo resuelve: el mensaje dice qué cambiar y se puede mostrar tal cual.
export class ArchivedBillReferenceError extends Error {
  constructor(reference: string) {
    super(`${reference} está archivada. Edita el pago y elige otra.`);
    this.name = "ArchivedBillReferenceError";
  }
}

export interface PayBillOccurrenceResult {
  occurrenceId: string;
  transactionId: string;
}

const readOccurrence = async (spaceId: string, occurrenceId: string) => {
  const occurrenceRef = doc(database, "spaces", spaceId, "billOccurrences", occurrenceId);
  let snapshot = await getDoc(occurrenceRef);
  if (snapshot.metadata.hasPendingWrites) {
    // Un envío anterior sin confirmar ya se ve como hecho: hay que saber si el servidor lo aceptó.
    await confirmWrite(waitForPendingWrites(database));
    snapshot = await getDoc(occurrenceRef);
  }
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia no encontrada: ${occurrenceId}`);
  }
  return { occurrenceRef, occurrence: billOccurrenceFromFirestore(snapshot) };
};

// Plan §8.3, batch atómico de "Marcar pagado":
// 1. Validar que la ocurrencia no tenga `linkedTransactionId`.
// 2. Crear la transacción de gasto (cuenta, categoría, monto, fecha efectiva).
// 3. Actualizar la ocurrencia a "paid" con `paidAt`/`linkedTransactionId`.
// 4. Cancelar la notificación asociada.
// 5. Invalidar queries (hook `usePayBillOccurrence`, no este repositorio).
//
// Los pasos 2/3 van en un solo `writeBatch` (mismo patrón que
// `spacesRepository#ensurePersonalSpace`): si la escritura de la ocurrencia
// es rechazada, la transacción tampoco se crea, y viceversa — nunca queda
// una transacción huérfana ni una ocurrencia marcada sin transacción. El
// candado real contra un doble tap creando dos gastos no es este batch (una
// carrera entre dos lecturas previas al commit no la evita del lado del
// cliente) sino la regla de Firestore `billOccurrenceUpdateValid`
// (firestore.rules): `linkedTransactionId` solo se puede fijar si
// `resource.data` (el documento ya confirmado en el servidor) todavía no lo
// tenía, así que el segundo commit en llegar es rechazado por el servidor
// aunque haya leído un estado "scheduled" obsoleto. Si la lectura inicial ya la
// encuentra pagada (reintento de un envío que sí llegó), devuelve ese gasto.
//
// El paso 4 (cancelar notificación) es un no-op documentado: sin
// `expo-notifications` instalado todavía (S-07.3) ninguna ocurrencia tiene
// `notificationIds` poblado, así que no hay nada que cancelar hoy. S-07.4
// vinculará ahí este mismo batch cuando la infraestructura exista.
export const payBillOccurrence = async (
  spaceId: string,
  uid: string,
  input: PayBillOccurrenceInput
): Promise<PayBillOccurrenceResult> => {
  const { occurrenceRef, occurrence } = await readOccurrence(spaceId, input.occurrenceId);
  if (occurrence.status === "paid" && occurrence.linkedTransactionId) {
    return { occurrenceId: occurrence.id, transactionId: occurrence.linkedTransactionId };
  }
  assertValidBillOccurrenceStatusTransition(occurrence.status, "paid");
  assertSingleLinkedTransaction(occurrence);

  const bill = await getBill(spaceId, occurrence.billId);
  const accountId = input.accountId ?? bill.defaultAccountId ?? UNASSIGNED_ACCOUNT_ID;
  const paidAt = input.paidAt ?? new Date();

  const [space, account, category] = await Promise.all([
    getSpace(spaceId),
    getAccount(spaceId, accountId),
    getSpaceCategory(spaceId, bill.categoryId),
  ]);

  if (account.archivedAt) throw new ArchivedBillReferenceError(`La cuenta ${account.name}`);
  if (category.archivedAt) throw new ArchivedBillReferenceError(`La categoría ${category.name}`);

  const candidate: TransactionCandidate = {
    type: "expense",
    amountMinor: occurrence.amountMinor,
    currency: bill.currency,
    accountId,
    categoryId: bill.categoryId,
  };
  validateTransactionInvariants(candidate, { space, account, category });

  const now = new Date();
  const transactionRef = doc(collection(database, "spaces", spaceId, "transactions"));
  const transactionPayload = stripUndefined({
    type: "expense" as const,
    status: "posted" as const,
    amountMinor: occurrence.amountMinor,
    currency: bill.currency,
    occurredAt: paidAt,
    accountId,
    categoryId: bill.categoryId,
    payee: bill.name,
    billOccurrenceId: occurrence.id,
    costNature: bill.recurrence ? "fixed" as const : undefined,
    createdBy: uid,
    updatedBy: uid,
    createdAt: now,
    updatedAt: serverTimestamp(),
    schemaVersion: 2 as const,
  });

  const batch = writeBatch(database);
  batch.set(transactionRef, transactionPayload);
  batch.update(occurrenceRef, {
    status: "paid",
    paidAt,
    paidFromAccountId: accountId,
    linkedTransactionId: transactionRef.id,
    updatedAt: now,
  });
  // Los recordatorios van con el envío: si llega tarde, también se cancelan.
  await confirmWrite(batch.commit().then(() => reconcileBillOccurrenceNotifications(spaceId, bill, {
    ...occurrence,
    status: "paid",
    paidAt,
    paidFromAccountId: accountId,
    linkedTransactionId: transactionRef.id,
  }).catch((error) => {
    console.error("No se pudo cancelar la notificación de la obligación pagada:", error);
  })));

  return { occurrenceId: occurrence.id, transactionId: transactionRef.id };
};

export interface UndoBillOccurrencePaymentInput {
  occurrenceId: string;
  // Gasto que se quiere anular, cuando se parte de él y no del pago.
  transactionId?: string;
}

export interface UndoBillOccurrencePaymentResult {
  occurrenceId: string;
  // Falta si el pago ya estaba deshecho y no se dijo de qué gasto se partía.
  transactionId?: string;
}

// Plan §8.3: "deshacer el pago debe requerir confirmación [U-06.3,
// ConfirmDialog] y anular o eliminar de forma controlada la transacción
// vinculada." Anexo §7.3 ("para históricos financieros, preferir anular,
// cancelar o archivar") descarta el borrado: la transacción vinculada se
// anula (`status: "void"`, misma transición que TransactionDetailV2#handleVoid)
// y la ocurrencia vuelve a "scheduled" soltando paidAt/paidFromAccountId/
// linkedTransactionId con `deleteField()` — mismo patrón que
// `updateBillOccurrence` ya usaba para este mismo arco (S-06.2). Un solo
// batch: si la transacción no puede anularse, la ocurrencia tampoco vuelve a
// "scheduled".
export const undoBillOccurrencePayment = async (
  spaceId: string,
  uid: string,
  input: UndoBillOccurrencePaymentInput
): Promise<UndoBillOccurrencePaymentResult> => {
  const { occurrenceRef, occurrence } = await readOccurrence(spaceId, input.occurrenceId);
  assertValidBillOccurrenceStatusTransition(occurrence.status, "scheduled");
  const linkedTransactionId = occurrence.linkedTransactionId;
  if (occurrence.status === "scheduled" && !linkedTransactionId) {
    return { occurrenceId: occurrence.id, transactionId: input.transactionId };
  }
  if (!linkedTransactionId) {
    throw new Error(`La ocurrencia "${occurrence.id}" no tiene una transacción vinculada para deshacer.`);
  }

  if (input.transactionId && input.transactionId !== linkedTransactionId) {
    throw new Error(`La transacción ${input.transactionId} ya no está vinculada a la ocurrencia "${occurrence.id}".`);
  }

  const transactionRef = doc(database, "spaces", spaceId, "transactions", linkedTransactionId);
  const transactionSnapshot = await getDoc(transactionRef);
  if (!transactionSnapshot.exists()) {
    throw new Error(`Transacción vinculada no encontrada: ${linkedTransactionId}`);
  }
  const transaction = financeTransactionFromFirestore(transactionSnapshot);
  assertValidStatusTransition(transaction.status, "void");
  const bill = await getBill(spaceId, occurrence.billId);

  const now = new Date();
  const batch = writeBatch(database);
  batch.update(transactionRef, { status: "void", updatedBy: uid, updatedAt: serverTimestamp() });
  batch.update(occurrenceRef, {
    status: "scheduled",
    paidAt: deleteField(),
    paidFromAccountId: deleteField(),
    linkedTransactionId: deleteField(),
    updatedAt: now,
  });
  await confirmWrite(batch.commit().then(() => reconcileBillOccurrenceNotifications(spaceId, bill, {
    ...occurrence,
    status: "scheduled",
    paidAt: null,
    paidFromAccountId: null,
    linkedTransactionId: null,
  }).catch((error) => {
    console.error("No se pudo reprogramar la notificación de la obligación:", error);
  })));

  return { occurrenceId: occurrence.id, transactionId: linkedTransactionId };
};
