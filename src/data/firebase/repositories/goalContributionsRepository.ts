import {
  collection, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query, runTransaction, serverTimestamp, Transaction, where,
} from "firebase/firestore";
import { database } from "../../../database";
import { TransactionCandidate, validateTransactionInvariants } from "../../../features/transactions/transactionInvariants";
import { GoalContributionAlreadySavedError, validateGoalContributionInvariants } from "../../../features/goals/goalInvariants";
import { calculateGoalProgress } from "../../../features/goals/goalProgressSelector";
import { GoalContribution } from "../../../models/GoalContribution";
import { stripUndefined } from "../../../services/helpers";
import { goalFromFirestore } from "../converters/goal";
import { goalContributionFromFirestore } from "../converters/goalContribution";
import { confirmWrite, listFromServer, newDocument, WriteAttempt } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getGoal } from "./goalsRepository";
import { getSpace } from "./spacesRepository";

export const listGoalContributions = async (spaceId: string): Promise<GoalContribution[]> =>
  listFromServer(query(collection(database, "spaces", spaceId, "goalContributions"), orderBy("occurredAt", "desc")), goalContributionFromFirestore);

// Siempre al servidor: sin conexión, una caché vacía haría creer que el movimiento no es un aporte.
export const getGoalContributionByTransaction = async (spaceId: string, transactionId: string): Promise<GoalContribution | null> => {
  const snapshot = await getDocsFromServer(query(collection(database, "spaces", spaceId, "goalContributions"), where("transactionId", "==", transactionId), limit(1)));
  return snapshot.docs.length > 0 ? goalContributionFromFirestore(snapshot.docs[0]) : null;
};

export type ContributeToGoalInput = { attempt?: WriteAttempt } & (
  | { goalId: string; source: "manual"; amountMinor: number; occurredAt: Date; note?: string }
  | { goalId: string; source: "transfer"; amountMinor: number; occurredAt: Date; sourceAccountId: string; note?: string }
);
export interface ContributeToGoalResult { contributionId: string; transactionId?: string; }

export const contributeToGoal = async (spaceId: string, uid: string, input: ContributeToGoalInput): Promise<ContributeToGoalResult> => {
  const attempt = input.attempt ?? {};
  const isRetry = !!attempt.id;
  const { ref: contributionRef, createdAt: now } = newDocument(collection(database, "spaces", spaceId, "goalContributions"), attempt);
  // Un aporte guardado no se puede volver a escribir: antes de repetirlo hay que saber si ya llegó.
  // Va antes de validar porque pudo completar la meta.
  if (isRetry) {
    const snapshot = await getDocFromServer(contributionRef);
    if (snapshot.exists()) {
      const saved = goalContributionFromFirestore(snapshot);
      const sourceAccountId = input.source === "transfer" ? input.sourceAccountId : undefined;
      if (saved.amountMinor !== input.amountMinor || saved.source !== input.source || saved.sourceAccountId !== sourceAccountId
        || saved.note !== input.note || saved.occurredAt.getTime() !== input.occurredAt.getTime()) {
        throw new GoalContributionAlreadySavedError();
      }
      return { contributionId: saved.id, transactionId: saved.transactionId };
    }
  }

  const goal = await getGoal(spaceId, input.goalId);
  const space = await getSpace(spaceId);
  validateGoalContributionInvariants({ amountMinor: input.amountMinor, currency: space.baseCurrency, source: input.source }, { goal });

  let transactionRef: ReturnType<typeof doc> | undefined;
  let transactionPayload: Record<string, unknown> | undefined;
  if (input.source === "transfer") {
    if (input.sourceAccountId === goal.linkedAccountId) throw new Error("Una transferencia requiere cuentas distintas.");
    const [sourceAccount, destinationAccount] = await Promise.all([
      getAccount(spaceId, input.sourceAccountId),
      getAccount(spaceId, goal.linkedAccountId as string),
    ]);
    const candidate: TransactionCandidate = { type: "transfer", amountMinor: input.amountMinor, currency: space.baseCurrency, sourceAccountId: input.sourceAccountId, destinationAccountId: goal.linkedAccountId as string };
    validateTransactionInvariants(candidate, { space, sourceAccount, destinationAccount });
    transactionRef = doc(collection(database, "spaces", spaceId, "transactions"));
    transactionPayload = stripUndefined({ ...candidate, status: "posted" as const, occurredAt: input.occurredAt, note: input.note, createdBy: uid, updatedBy: uid, createdAt: now, updatedAt: serverTimestamp(), schemaVersion: 2 as const });
  }

  const contributionPayload = stripUndefined({ goalId: input.goalId, amountMinor: input.amountMinor, currency: space.baseCurrency, source: input.source, transactionId: transactionRef?.id, sourceAccountId: input.source === "transfer" ? input.sourceAccountId : undefined, note: input.note, occurredAt: input.occurredAt, createdBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2 as const });
  const contributions = await listFromServer(query(collection(database, "spaces", spaceId, "goalContributions"), where("goalId", "==", goal.id)), goalContributionFromFirestore);
  const completesGoal = calculateGoalProgress(goal, [...contributions, { id: contributionRef.id, ...contributionPayload } as GoalContribution]).isComplete;

  // Transacción y no lote: sin red falla en vez de quedar en cola, y el reintento sabe a qué atenerse.
  await confirmWrite(runTransaction(database, async (transaction) => {
    if (transactionRef && transactionPayload) transaction.set(transactionRef, transactionPayload);
    transaction.set(contributionRef, contributionPayload);
    if (completesGoal) transaction.update(doc(database, "spaces", spaceId, "goals", goal.id), { status: "completed", updatedAt: now });
  }));
  return { contributionId: contributionRef.id, transactionId: transactionRef?.id };
};

// Firestore exige leer todo antes de escribir: devuelve la escritura para que quien llama lea antes lo suyo.
// Es `null` si el aporte ya no existe.
export const prepareGoalContributionUndo = async (transaction: Transaction, spaceId: string, contributionId: string) => {
  const contributionRef = doc(database, "spaces", spaceId, "goalContributions", contributionId);
  const contributionSnapshot = await transaction.get(contributionRef);
  if (!contributionSnapshot.exists()) return null;
  const contribution = goalContributionFromFirestore(contributionSnapshot);

  const goalRef = doc(database, "spaces", spaceId, "goals", contribution.goalId);
  const goalSnapshot = await transaction.get(goalRef);
  const goal = goalSnapshot.exists() ? goalFromFirestore(goalSnapshot) : null;
  let completedGoalStatus: "active" | "completed" | undefined;
  if (goal?.status === "completed") {
    const snapshot = await getDocsFromServer(query(collection(database, "spaces", spaceId, "goalContributions"), where("goalId", "==", goal.id)));
    const remaining = snapshot.docs.filter(({ id }) => id !== contributionId).map(goalContributionFromFirestore);
    completedGoalStatus = calculateGoalProgress(goal, remaining).isComplete ? "completed" : "active";
  }

  return {
    contribution,
    write: () => {
      transaction.delete(contributionRef);
      // Se escribe aunque siga completada: así, dos aportes deshechos a la vez chocan y el segundo vuelve a sumar.
      if (completedGoalStatus) transaction.update(goalRef, { status: completedGoalStatus, updatedAt: new Date() });
    },
  };
};

// Si el aporte ya no existe, el resultado que se pedía ya está logrado y no se escribe nada.
export const undoGoalContribution = (spaceId: string, uid: string, contributionId: string): Promise<void> =>
  confirmWrite(runTransaction(database, async (transaction) => {
    const undo = await prepareGoalContributionUndo(transaction, spaceId, contributionId);
    if (!undo) return;
    const { transactionId } = undo.contribution;
    const transferRef = transactionId ? doc(database, "spaces", spaceId, "transactions", transactionId) : null;
    const transfer = transferRef && await transaction.get(transferRef);

    undo.write();
    if (transferRef && transfer?.exists() && transfer.data().status !== "void") {
      transaction.update(transferRef, { status: "void", updatedBy: uid, updatedAt: serverTimestamp() });
    }
  }));
