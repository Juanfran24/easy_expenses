import { collection, doc, getDocs, orderBy, query, writeBatch } from "firebase/firestore";
import { database } from "../../../database";
import { TransactionCandidate, validateTransactionInvariants } from "../../../features/transactions/transactionInvariants";
import { validateGoalContributionInvariants } from "../../../features/goals/goalInvariants";
import { calculateGoalProgress } from "../../../features/goals/goalProgressSelector";
import { GoalContribution } from "../../../models/GoalContribution";
import { stripUndefined } from "../../../services/helpers";
import { goalContributionFromFirestore } from "../converters/goalContribution";
import { getAccount } from "./accountsRepository";
import { getGoal } from "./goalsRepository";
import { getSpace } from "./spacesRepository";

export const listGoalContributions = async (spaceId: string): Promise<GoalContribution[]> => {
  const snapshot = await getDocs(query(collection(database, "spaces", spaceId, "goalContributions"), orderBy("occurredAt", "desc")));
  return snapshot.docs.map(goalContributionFromFirestore);
};

export type ContributeToGoalInput =
  | { goalId: string; source: "manual"; amountMinor: number; occurredAt: Date; note?: string }
  | { goalId: string; source: "transfer"; amountMinor: number; occurredAt: Date; sourceAccountId: string; note?: string };
export interface ContributeToGoalResult { contributionId: string; transactionId?: string; }

export const contributeToGoal = async (spaceId: string, uid: string, input: ContributeToGoalInput): Promise<ContributeToGoalResult> => {
  const goal = await getGoal(spaceId, input.goalId);
  const space = await getSpace(spaceId);
  validateGoalContributionInvariants({ amountMinor: input.amountMinor, currency: space.baseCurrency, source: input.source }, { goal });

  const now = new Date();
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
    transactionPayload = stripUndefined({ ...candidate, status: "posted" as const, occurredAt: input.occurredAt, note: input.note, createdBy: uid, updatedBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2 as const });
  }

  const contributionRef = doc(collection(database, "spaces", spaceId, "goalContributions"));
  const contributionPayload = stripUndefined({ goalId: input.goalId, amountMinor: input.amountMinor, currency: space.baseCurrency, source: input.source, transactionId: transactionRef?.id, sourceAccountId: input.source === "transfer" ? input.sourceAccountId : undefined, note: input.note, occurredAt: input.occurredAt, createdBy: uid, createdAt: now, updatedAt: now, schemaVersion: 2 as const });
  const contributions = await listGoalContributions(spaceId);
  const completesGoal = calculateGoalProgress(goal, [...contributions, { id: contributionRef.id, ...contributionPayload } as GoalContribution]).isComplete;

  const batch = writeBatch(database);
  if (transactionRef && transactionPayload) batch.set(transactionRef, transactionPayload);
  batch.set(contributionRef, contributionPayload);
  if (completesGoal) batch.update(doc(database, "spaces", spaceId, "goals", goal.id), { status: "completed", updatedAt: now });
  await batch.commit();
  return { contributionId: contributionRef.id, transactionId: transactionRef?.id };
};
