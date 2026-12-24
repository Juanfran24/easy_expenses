import {
  collection,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocsFromServer,
  limit as firestoreLimit,
  orderBy,
  query,
  QueryConstraint,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import {
  FinanceTransaction,
  TransactionStatus,
  TransactionType,
} from "../../../models/FinanceTransaction";
import {
  assertTransactionTypeNotLocked,
  assertValidStatusTransition,
  TransactionCandidate,
  TransactionInvariantContext,
  validateTransactionInvariants,
} from "../../../features/transactions/transactionInvariants";
import { GoalContributionLockedError } from "../../../features/goals/goalInvariants";
import { financeTransactionFromFirestore } from "../converters/financeTransaction";
import { accountFromFirestore } from "../converters/account";
import { spaceCategoryFromFirestore } from "../converters/spaceCategory";
import { spaceFromFirestore } from "../converters/space";
import { confirmWrite, convertDocuments, listFromServer, newDocument, WriteAttempt } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getGoalContributionByTransaction, prepareGoalContributionUndo } from "./goalContributionsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

export interface NewTransactionInput {
  type: TransactionType;
  amountMinor: number;
  currency: CurrencyCode;
  occurredAt: Date;
  accountId?: string;
  sourceAccountId?: string;
  destinationAccountId?: string;
  categoryId?: string;
  payee?: string;
  note?: string;
  costNature?: "fixed" | "variable";
  billOccurrenceId?: string;
  recurringOccurrenceId?: string;
  paidByMemberId?: string;
  attempt?: WriteAttempt;
}

// accountId/sourceAccountId/destinationAccountId/categoryId aceptan `null`
// explícito para retirar el campo (vía `deleteField()`, no un literal
// `null`) cuando un cambio de tipo deja de necesitarlo — p. ej. de
// "transfer" a "expense" hay que soltar source/destination y agregar
// accountId/categoryId. payee/note también aceptan `null`: así se vacían.
// Omitir un campo conserva su valor actual, igual que el resto de
// repositorios (`stripUndefined`).
export interface TransactionUpdateInput {
  type?: TransactionType;
  amountMinor?: number;
  currency?: CurrencyCode;
  occurredAt?: Date;
  accountId?: string | null;
  sourceAccountId?: string | null;
  destinationAccountId?: string | null;
  categoryId?: string | null;
  payee?: string | null;
  note?: string | null;
  costNature?: "fixed" | "variable";
  status?: TransactionStatus;
  paidByMemberId?: string;
}

const REFERENCE_FIELDS = [
  "accountId",
  "sourceAccountId",
  "destinationAccountId",
  "categoryId",
] as const;
const CLEARABLE_FIELDS = [...REFERENCE_FIELDS, "payee", "note"] as const;
const GOAL_LOCKED_FIELDS = ["type", "amountMinor", ...REFERENCE_FIELDS] as const;

const resolveReferences = async (spaceId: string, candidate: TransactionCandidate) => {
  const [account, sourceAccount, destinationAccount, category] = await Promise.all([
    candidate.accountId ? getAccount(spaceId, candidate.accountId) : null,
    candidate.sourceAccountId ? getAccount(spaceId, candidate.sourceAccountId) : null,
    candidate.destinationAccountId ? getAccount(spaceId, candidate.destinationAccountId) : null,
    candidate.categoryId ? getSpaceCategory(spaceId, candidate.categoryId) : null,
  ]);
  return { account, sourceAccount, destinationAccount, category };
};

// `limitCount` (S-05.5): el formulario solo necesita las últimas N para
// derivar sugerencias de cuenta/categoría recientes, no el historial
// completo — la paginación real por rangos de `occurredAt` para la lista es
// S-05.6, esto es una cota simple, no ese mecanismo.
export const listTransactions = async (
  spaceId: string,
  limitCount?: number,
  // Ya lee siempre del servidor: se retira cuando ExportMovements deje de pasarlo.
  _source?: "server"
): Promise<FinanceTransaction[]> => {
  const constraints: QueryConstraint[] = [orderBy("occurredAt", "desc")];
  if (limitCount !== undefined) {
    constraints.push(firestoreLimit(limitCount));
  }
  const q = query(collection(database, "spaces", spaceId, "transactions"), ...constraints);
  return listFromServer(q, financeTransactionFromFirestore);
};

export const getTransaction = async (spaceId: string, transactionId: string): Promise<FinanceTransaction> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "transactions", transactionId));
  if (!snapshot.exists()) {
    throw new Error("No encontramos este movimiento.");
  }
  return financeTransactionFromFirestore(snapshot);
};

// S-05.6: filtro por cuenta/categoría/rango de fecha para la lista paginada.
// `accountId` solo compara contra el campo `accountId` (ingreso/gasto) — una
// transferencia no lo tiene, usa `sourceAccountId`/`destinationAccountId` en
// su lugar, así que filtrar por cuenta no trae transferencias que la
// involucren. Documentado como pendiente del cierre de esta sesión, no
// resuelto aquí: cubrir eso exigiría una consulta OR sobre tres campos
// (accountId, sourceAccountId, destinationAccountId) con su propio juego de
// índices, fuera del alcance `M` de la ficha.
export interface TransactionsPageFilter {
  accountId?: string;
  categoryId?: string;
  startAt?: Date;
  endAt?: Date;
  endBefore?: Date;
  // U-05.2 (anexo §8.4: "Orden con etiquetas 'Más recientes' y 'Más
  // antiguas'"): ambos `orderBy` de abajo cambian de dirección juntos, nunca
  // uno solo — es exactamente la lectura inversa del mismo índice compuesto
  // que ya existe para "desc" (Firestore puede recorrer un índice compuesto
  // en cualquier dirección sin necesitar uno nuevo), así que "asc" no agrega
  // ningún índice a `firestore.indexes.json`.
  order?: "asc" | "desc";
}

export interface TransactionsPageCursor {
  occurredAt: Timestamp;
  id: string;
}

export interface TransactionsPage {
  items: FinanceTransaction[];
  nextCursor: TransactionsPageCursor | null;
}

// Paginación real por rangos de `occurredAt` (plan §15): a diferencia de
// `listTransactions`/`limitCount` (S-05.5, cota simple para sugerencias
// recientes), esta consulta pagina de verdad con cursor y no descarga el
// historial completo. Ordena por `occurredAt desc` con `documentId() desc`
// como desempate estable — sin el segundo campo, varias transacciones con el
// mismo `occurredAt` exacto podrían repetirse o saltarse entre páginas.
// Los índices compuestos que este filtro necesita están versionados en
// `firestore.indexes.json` (no desplegados esta sesión).
export const listTransactionsPage = async (
  spaceId: string,
  filter: TransactionsPageFilter = {},
  pageSize: number,
  cursor?: TransactionsPageCursor,
  // Ya lee siempre del servidor: se retira cuando BankAlertReview deje de pasarlo.
  _source?: "server"
): Promise<TransactionsPage> => {
  const direction = filter.order ?? "desc";
  const constraints: QueryConstraint[] = [];
  if (filter.accountId) constraints.push(where("accountId", "==", filter.accountId));
  if (filter.categoryId) constraints.push(where("categoryId", "==", filter.categoryId));
  if (filter.startAt) constraints.push(where("occurredAt", ">=", filter.startAt));
  if (filter.endAt) constraints.push(where("occurredAt", "<=", filter.endAt));
  if (filter.endBefore) constraints.push(where("occurredAt", "<", filter.endBefore));
  constraints.push(orderBy("occurredAt", direction), orderBy(documentId(), direction));
  if (cursor) constraints.push(startAfter(cursor.occurredAt, cursor.id));
  constraints.push(firestoreLimit(pageSize));

  const q = query(collection(database, "spaces", spaceId, "transactions"), ...constraints);
  const snapshot = await getDocsFromServer(q);
  const items = convertDocuments(snapshot.docs, financeTransactionFromFirestore);
  const lastDoc = snapshot.docs[snapshot.docs.length - 1];
  // El modelo usa Date para la UI; el cursor conserva la precisión del servidor.
  const nextCursor: TransactionsPageCursor | null =
    lastDoc && snapshot.docs.length === pageSize
      ? { occurredAt: lastDoc.get("occurredAt") as Timestamp, id: lastDoc.id }
      : null;

  return { items, nextCursor };
};

// Salida de la ficha S-05.4: mover dinero entre cuentas deja de contarse
// como gasto o ingreso — `type: "transfer"` es un tipo de primera clase que
// este repositorio ya sabe validar y escribir. Toda transacción nueva nace
// "posted" (v1 no tiene borradores, mismo criterio que ADR-0009 fijó para la
// migración); anular es una transición explícita vía `updateTransaction`.
export const createTransaction = async (
  spaceId: string,
  uid: string,
  { attempt, ...input }: NewTransactionInput
): Promise<FinanceTransaction> => {
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, input);

  validateTransactionInvariants(input, { space, ...references });

  const { ref, createdAt } = newDocument(collection(database, "spaces", spaceId, "transactions"), attempt);
  const payload = newTransactionPayload(uid, input, createdAt);
  await confirmWrite(setDoc(ref, { ...payload, updatedAt: serverTimestamp() }));
  return { id: ref.id, ...payload } as FinanceTransaction;
};

// Es lo que se devuelve; al guardar, `updatedAt` lo pone el servidor.
const newTransactionPayload = (uid: string, input: Omit<NewTransactionInput, "attempt">, now = new Date()) =>
  stripUndefined({
    ...input,
    status: "posted" as TransactionStatus,
    createdBy: uid,
    updatedBy: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2 as const,
  });

type ImportedTransactionDetails = Pick<NewTransactionInput, "amountMinor" | "occurredAt" | "payee"> & {
  currency: "COP";
};

export type ImportedTransactionInput = ImportedTransactionDetails & (
  | { type: "expense" | "income"; accountId: string; categoryId: string }
  | { type: "transfer"; sourceAccountId: string; destinationAccountId: string }
);

export const newImportedExpenseId = (spaceId: string) =>
  doc(collection(database, "spaces", spaceId, "transactions")).id;

export class ImportedExpenseValidationError extends Error {}

// The write id already holds a movement with other data: an earlier attempt was
// committed. The existing movement is left untouched.
export class ImportedTransactionAlreadySavedError extends Error {}

export async function saveImportedTransaction(
  spaceId: string,
  uid: string,
  attemptId: string,
  input: ImportedTransactionInput,
  isCurrent: () => boolean,
): Promise<FinanceTransaction> {
  const assertCurrent = () => {
    if (!isCurrent() || auth.currentUser?.uid !== uid) throw new Error("Cambió la sesión o el espacio.");
  };
  assertCurrent();
  const { type, amountMinor, occurredAt, currency, payee } = input;
  if (!Number.isFinite(occurredAt.getTime())) {
    throw new ImportedExpenseValidationError("Revisa la fecha del movimiento.");
  }
  const references = input.type === "transfer"
    ? { sourceAccountId: input.sourceAccountId, destinationAccountId: input.destinationAccountId }
    : { accountId: input.accountId, categoryId: input.categoryId };
  const candidate: NewTransactionInput = { type, amountMinor, occurredAt, currency, payee, ...references };
  const ref = doc(database, "spaces", spaceId, "transactions", attemptId);
  return runTransaction(database, async (transaction) => {
    assertCurrent();
    const snapshot = await transaction.get(ref);
    assertCurrent();
    if (snapshot.exists()) {
      const saved = financeTransactionFromFirestore(snapshot);
      if (saved.createdBy === uid && saved.type === type && saved.currency === currency
        && saved.amountMinor === amountMinor && saved.occurredAt.getTime() === occurredAt.getTime()
        && saved.payee === payee && REFERENCE_FIELDS.every((field) => saved[field] === candidate[field])) {
        return saved;
      }
      throw new ImportedTransactionAlreadySavedError("El intento ya corresponde a otro movimiento.");
    }

    const readAccount = async (id?: string) => {
      if (!id) return null;
      const snapshot = await transaction.get(doc(database, "spaces", spaceId, "accounts", id));
      return snapshot.exists() ? accountFromFirestore(snapshot) : null;
    };
    const readCategory = async (id?: string) => {
      if (!id) return null;
      const snapshot = await transaction.get(doc(database, "spaces", spaceId, "categories", id));
      return snapshot.exists() ? spaceCategoryFromFirestore(snapshot) : null;
    };
    const [spaceSnapshot, account, sourceAccount, destinationAccount, category] = await Promise.all([
      transaction.get(doc(database, "spaces", spaceId)),
      readAccount(candidate.accountId),
      readAccount(candidate.sourceAccountId),
      readAccount(candidate.destinationAccountId),
      readCategory(candidate.categoryId),
    ]);
    const space = spaceSnapshot.exists() ? spaceFromFirestore(spaceSnapshot) : null;
    if (space?.type !== "personal" || space.ownerId !== uid || space.baseCurrency !== "COP") {
      throw new ImportedExpenseValidationError("Solo puedes importar movimientos a tu espacio Personal en COP.");
    }
    try {
      validateTransactionInvariants(candidate, { space, account, sourceAccount, destinationAccount, category });
      if ([account, sourceAccount, destinationAccount].some((entry) => entry && entry.currency !== "COP")) {
        throw new Error("Las cuentas deben estar en COP.");
      }
    } catch {
      throw new ImportedExpenseValidationError(type === "transfer"
        ? "Revisa que las cuentas estén disponibles, sean distintas y estén en COP."
        : "Revisa la cuenta y la categoría: una de las opciones ya no está disponible.");
    }
    assertCurrent();
    const payload = newTransactionPayload(uid, candidate);
    transaction.set(ref, { ...payload, updatedAt: serverTimestamp() });
    return { id: attemptId, ...payload } as FinanceTransaction;
  });
}

export const updateTransaction = async (
  spaceId: string,
  transactionId: string,
  uid: string,
  patch: TransactionUpdateInput
): Promise<{ id: string; goalContributionUndone?: boolean; billPaymentUpdated?: boolean }> => {
  const transactionRef = doc(database, "spaces", spaceId, "transactions", transactionId);
  const snapshot = await getDoc(transactionRef);
  if (!snapshot.exists()) {
    throw new Error(`Transacción no encontrada: ${transactionId}`);
  }
  const existing = financeTransactionFromFirestore(snapshot);

  const nextType = patch.type ?? existing.type;
  assertTransactionTypeNotLocked(existing, nextType);
  // S-05.7: "anular"/"confirmar" son transiciones de estado explícitas, no
  // un campo más — mismo candado que el tipo arriba, antes de tocar
  // cualquier otra cosa del patch.
  if (patch.status !== undefined) {
    assertValidStatusTransition(existing.status, patch.status);
  }

  // El formulario reenvía todos los datos: solo cuenta como cambio lo que difiere de lo guardado.
  const changesLockedField = GOAL_LOCKED_FIELDS.some(
    (field) => patch[field] !== undefined && (patch[field] ?? undefined) !== existing[field]
  );
  const contribution = existing.type === "transfer" && (patch.status === "void" || changesLockedField)
    ? await getGoalContributionByTransaction(spaceId, transactionId)
    : null;
  if (contribution && changesLockedField) throw new GoalContributionLockedError();

  const resolveField = (
    patchValue: string | null | undefined,
    existingValue: string | undefined
  ): string | undefined =>
    patchValue === null ? undefined : patchValue !== undefined ? patchValue : existingValue;

  const candidate: TransactionCandidate = {
    type: nextType,
    amountMinor: patch.amountMinor ?? existing.amountMinor,
    currency: patch.currency ?? existing.currency,
    accountId: resolveField(patch.accountId, existing.accountId),
    sourceAccountId: resolveField(patch.sourceAccountId, existing.sourceAccountId),
    destinationAccountId: resolveField(patch.destinationAccountId, existing.destinationAccountId),
    categoryId: resolveField(patch.categoryId, existing.categoryId),
  };

  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, candidate);
  // Plan §9.1: "no seleccionar [una cuenta/categoría archivada] en registros
  // nuevos" no alcanza a una referencia que ya estaba guardada y sigue
  // igual — el formulario reenvía todas, así que solo es selección nueva la
  // que difiere de lo guardado.
  const context: TransactionInvariantContext = {
    space,
    ...references,
    newSelections: {
      account: candidate.accountId !== existing.accountId,
      sourceAccount: candidate.sourceAccountId !== existing.sourceAccountId,
      destinationAccount: candidate.destinationAccountId !== existing.destinationAccountId,
      category: candidate.categoryId !== existing.categoryId,
    },
  };
  validateTransactionInvariants(candidate, context);

  const payload: Record<string, unknown> = stripUndefined({
    ...patch,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
  CLEARABLE_FIELDS.forEach((field) => {
    if (patch[field] === null) {
      payload[field] = deleteField();
    }
  });

  // Un gasto publicado sigue ligado a su cuota: Plan muestra de ella el monto, la fecha y la cuenta.
  // En un espacio compartido no se llega aquí: las reglas solo dejan editarlo al servidor.
  const billPaymentUpdated = !!existing.billOccurrenceId && existing.status === "posted"
    && [patch.amountMinor, patch.occurredAt, patch.accountId].some((value) => value !== undefined);

  if (contribution) {
    await confirmWrite(runTransaction(database, async (transaction) => {
      const undo = await prepareGoalContributionUndo(transaction, spaceId, contribution.id);
      transaction.update(transactionRef, payload);
      undo?.write();
    }));
  } else if (existing.billOccurrenceId && billPaymentUpdated) {
    const batch = writeBatch(database);
    batch.update(transactionRef, payload);
    batch.update(doc(database, "spaces", spaceId, "billOccurrences", existing.billOccurrenceId), {
      amountMinor: candidate.amountMinor,
      paidAt: patch.occurredAt ?? existing.occurredAt,
      paidFromAccountId: candidate.accountId,
      updatedAt: new Date(),
    });
    await confirmWrite(batch.commit());
  } else {
    await confirmWrite(updateDoc(transactionRef, payload));
  }
  return { id: transactionId, goalContributionUndone: !!contribution, billPaymentUpdated };
};
