import { collection, deleteField, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { database } from "../../../database";
import { stripUndefined } from "../../../services/helpers";
import {
  assertSingleLinkedRecurringTransaction,
  assertValidRecurringOccurrenceStatusTransition,
} from "../../../features/recurrence/recurringRuleInvariants";
import {
  TransactionCandidate,
  assertValidStatusTransition,
  validateTransactionInvariants,
} from "../../../features/transactions/transactionInvariants";
import { recurringOccurrenceFromFirestore } from "../converters/recurringOccurrence";
import { financeTransactionFromFirestore } from "../converters/financeTransaction";
import { confirmWrite } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getRecurringRule } from "./recurringRulesRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

export interface ConfirmRecurringOccurrenceInput {
  occurrenceId: string;
  confirmedAt?: Date;
}

export interface ConfirmRecurringOccurrenceResult {
  occurrenceId: string;
  transactionId: string;
}

// S-07.2: confirmar una ocurrencia recurrente publica el ingreso/gasto y
// enlaza ambos documentos en un solo batch. Hasta este gesto explícito la
// ocurrencia `pending` no afecta balances.
export const confirmRecurringOccurrence = async (
  spaceId: string,
  uid: string,
  input: ConfirmRecurringOccurrenceInput
): Promise<ConfirmRecurringOccurrenceResult> => {
  const occurrenceRef = doc(
    database,
    "spaces",
    spaceId,
    "recurringOccurrences",
    input.occurrenceId
  );
  const occurrenceSnapshot = await getDoc(occurrenceRef);
  if (!occurrenceSnapshot.exists()) {
    throw new Error(`Ocurrencia recurrente no encontrada: ${input.occurrenceId}`);
  }
  const occurrence = recurringOccurrenceFromFirestore(occurrenceSnapshot);
  assertValidRecurringOccurrenceStatusTransition(occurrence.status, "confirmed");
  assertSingleLinkedRecurringTransaction(occurrence);

  const rule = await getRecurringRule(spaceId, occurrence.ruleId);
  const confirmedAt = input.confirmedAt ?? new Date();
  const [space, account, category] = await Promise.all([
    getSpace(spaceId),
    getAccount(spaceId, rule.accountId),
    getSpaceCategory(spaceId, rule.categoryId),
  ]);

  const candidate: TransactionCandidate = {
    type: rule.type,
    amountMinor: occurrence.amountMinor,
    currency: rule.currency,
    accountId: rule.accountId,
    categoryId: rule.categoryId,
  };
  validateTransactionInvariants(candidate, { space, account, category });

  const now = new Date();
  const transactionRef = doc(collection(database, "spaces", spaceId, "transactions"));
  const transactionPayload = stripUndefined({
    type: rule.type,
    status: "posted" as const,
    amountMinor: occurrence.amountMinor,
    currency: rule.currency,
    occurredAt: confirmedAt,
    accountId: rule.accountId,
    categoryId: rule.categoryId,
    payee: rule.payee,
    recurringOccurrenceId: occurrence.id,
    createdBy: uid,
    updatedBy: uid,
    createdAt: now,
    updatedAt: serverTimestamp(),
    schemaVersion: 2 as const,
  });

  const batch = writeBatch(database);
  batch.set(transactionRef, transactionPayload);
  batch.update(occurrenceRef, {
    status: "confirmed",
    confirmedAt,
    linkedTransactionId: transactionRef.id,
    updatedAt: now,
  });
  await confirmWrite(batch.commit());

  return { occurrenceId: occurrence.id, transactionId: transactionRef.id };
};

export interface UndoRecurringOccurrenceConfirmationInput {
  occurrenceId: string;
}

export interface UndoRecurringOccurrenceConfirmationResult {
  occurrenceId: string;
  transactionId: string;
}

// Simétrico con undoBillOccurrencePayment: la transacción se anula y la
// ocurrencia vuelve a `pending`, soltando el vínculo en el mismo batch.
export const undoRecurringOccurrenceConfirmation = async (
  spaceId: string,
  uid: string,
  input: UndoRecurringOccurrenceConfirmationInput
): Promise<UndoRecurringOccurrenceConfirmationResult> => {
  const occurrenceRef = doc(
    database,
    "spaces",
    spaceId,
    "recurringOccurrences",
    input.occurrenceId
  );
  const occurrenceSnapshot = await getDoc(occurrenceRef);
  if (!occurrenceSnapshot.exists()) {
    throw new Error(`Ocurrencia recurrente no encontrada: ${input.occurrenceId}`);
  }
  const occurrence = recurringOccurrenceFromFirestore(occurrenceSnapshot);
  assertValidRecurringOccurrenceStatusTransition(occurrence.status, "pending");
  const linkedTransactionId = occurrence.linkedTransactionId;
  if (!linkedTransactionId) {
    throw new Error(
      `La ocurrencia recurrente "${occurrence.id}" no tiene una transacción vinculada para deshacer.`
    );
  }

  const transactionRef = doc(database, "spaces", spaceId, "transactions", linkedTransactionId);
  const transactionSnapshot = await getDoc(transactionRef);
  if (!transactionSnapshot.exists()) {
    throw new Error(`Transacción vinculada no encontrada: ${linkedTransactionId}`);
  }
  const transaction = financeTransactionFromFirestore(transactionSnapshot);
  assertValidStatusTransition(transaction.status, "void");

  const now = new Date();
  const batch = writeBatch(database);
  batch.update(transactionRef, { status: "void", updatedBy: uid, updatedAt: serverTimestamp() });
  batch.update(occurrenceRef, {
    status: "pending",
    confirmedAt: deleteField(),
    linkedTransactionId: deleteField(),
    updatedAt: now,
  });
  await confirmWrite(batch.commit());

  return { occurrenceId: occurrence.id, transactionId: linkedTransactionId };
};
