import {
  collection,
  deleteField,
  doc,
  getDoc,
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
import { RecurringOccurrence, RecurringOccurrenceStatus } from "../../../models/RecurringOccurrence";
import {
  assertSingleLinkedRecurringTransaction,
  assertValidRecurringOccurrenceStatusTransition,
} from "../../../features/recurrence/recurringRuleInvariants";
import { recurringOccurrenceFromFirestore } from "../converters/recurringOccurrence";
import { confirmWrite, listFromServer, newDocument, WriteAttempt } from "../documentAccess";

// Mismo patrón que billOccurrencesRepository.ts (S-06.1).
export interface NewRecurringOccurrenceInput {
  ruleId: string;
  occurredAt: Date;
  amountMinor: number;
}

export interface RecurringOccurrenceUpdateInput {
  status?: RecurringOccurrenceStatus;
  confirmedAt?: Date | null;
  linkedTransactionId?: string | null;
}

const NULLABLE_FIELDS = ["confirmedAt", "linkedTransactionId"] as const;

const assertSafeAmount = (amountMinor: number | undefined) => {
  if (amountMinor !== undefined && !isSafeAmountMinor(amountMinor)) {
    throw new Error(`Monto inválido: ${amountMinor}. Debe ser un entero mayor que cero.`);
  }
};

export const listRecurringOccurrences = async (
  spaceId: string,
  ruleId?: string
): Promise<RecurringOccurrence[]> => {
  const constraints: QueryConstraint[] = [];
  if (ruleId) constraints.push(where("ruleId", "==", ruleId));
  constraints.push(orderBy("occurredAt", "asc"));

  const q = query(collection(database, "spaces", spaceId, "recurringOccurrences"), ...constraints);
  return listFromServer(q, recurringOccurrenceFromFirestore);
};

export const getRecurringOccurrence = async (
  spaceId: string,
  occurrenceId: string
): Promise<RecurringOccurrence> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "recurringOccurrences", occurrenceId));
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia recurrente no encontrada: ${occurrenceId}`);
  }
  return recurringOccurrenceFromFirestore(snapshot);
};

// Toda ocurrencia nace "pending" (plan §8.4: "presenta pendientes para
// confirmar"). Sin id determinista — para uso manual/futuro (mismo rol que
// createBillOccurrence frente a createMissingBillOccurrences).
export const createRecurringOccurrence = async (
  spaceId: string,
  { attempt, ...input }: NewRecurringOccurrenceInput & { attempt?: WriteAttempt }
): Promise<RecurringOccurrence> => {
  assertSafeAmount(input.amountMinor);

  const { ref, createdAt } = newDocument(collection(database, "spaces", spaceId, "recurringOccurrences"), attempt);
  const payload = stripUndefined({
    ...input,
    status: "pending" as RecurringOccurrenceStatus,
    createdAt,
    updatedAt: createdAt,
    schemaVersion: 2 as const,
  });

  await confirmWrite(setDoc(ref, payload));
  return { id: ref.id, ...payload } as RecurringOccurrence;
};

// Variante con id determinista (plan §8.4: "identificadores deterministas
// por regla y fecha para no duplicar") — la usa
// features/recurrence/materializeRecurringOccurrences.ts al generar la
// serie de una regla. `setDoc` (no `addDoc`): si el documento ya existe con
// ese id (otra materialización concurrente lo creó primero), sobrescribe
// con el mismo contenido en vez de fallar — inofensivo porque el contenido
// es determinista para la misma regla+fecha, nunca produce un duplicado.
export const createRecurringOccurrenceWithId = async (
  spaceId: string,
  occurrenceId: string,
  input: NewRecurringOccurrenceInput
): Promise<RecurringOccurrence> => {
  assertSafeAmount(input.amountMinor);

  const now = new Date();
  const payload = stripUndefined({
    ...input,
    status: "pending" as RecurringOccurrenceStatus,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2 as const,
  });

  await confirmWrite(setDoc(doc(database, "spaces", spaceId, "recurringOccurrences", occurrenceId), payload));
  return { id: occurrenceId, ...payload } as RecurringOccurrence;
};

export const updateRecurringOccurrence = async (
  spaceId: string,
  occurrenceId: string,
  patch: RecurringOccurrenceUpdateInput
): Promise<{ id: string }> => {
  const occurrenceRef = doc(database, "spaces", spaceId, "recurringOccurrences", occurrenceId);
  const snapshot = await getDoc(occurrenceRef);
  if (!snapshot.exists()) {
    throw new Error(`Ocurrencia recurrente no encontrada: ${occurrenceId}`);
  }
  const existing = recurringOccurrenceFromFirestore(snapshot);

  if (patch.status !== undefined) {
    assertValidRecurringOccurrenceStatusTransition(existing.status, patch.status);
  }
  if (patch.linkedTransactionId) {
    assertSingleLinkedRecurringTransaction(existing);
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

  await confirmWrite(updateDoc(occurrenceRef, payload));
  return { id: occurrenceId };
};
