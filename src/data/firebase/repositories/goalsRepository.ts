import { collection, deleteDoc, doc, getDoc, orderBy, query, setDoc, updateDoc } from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { GoalCandidate, assertValidGoalStatusTransition, validateGoalInvariants } from "../../../features/goals/goalInvariants";
import { GoalStatus, SavingsGoal } from "../../../models/SavingsGoal";
import { stripUndefined } from "../../../services/helpers";
import { goalFromFirestore } from "../converters/goal";
import { confirmWrite, listFromServer, newDocument, WriteAttempt } from "../documentAccess";
import { getAccount } from "./accountsRepository";
import { getSpace } from "./spacesRepository";

export interface NewGoalInput { name: string; targetAmountMinor: number; currency: CurrencyCode; targetDate?: Date | null; linkedAccountId?: string | null; icon: string; color: string; attempt?: WriteAttempt; }
export interface GoalUpdateInput { name?: string; targetAmountMinor?: number; targetDate?: Date | null; linkedAccountId?: string | null; icon?: string; color?: string; }

const resolveLinkedAccount = async (spaceId: string, linkedAccountId?: string | null) =>
  linkedAccountId ? getAccount(spaceId, linkedAccountId) : undefined;

export const listGoals = (spaceId: string): Promise<SavingsGoal[]> =>
  listFromServer(query(collection(database, "spaces", spaceId, "goals"), orderBy("createdAt", "desc")), goalFromFirestore);

export const getGoal = async (spaceId: string, goalId: string): Promise<SavingsGoal> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "goals", goalId));
  if (!snapshot.exists()) throw new Error(`Meta no encontrada: ${goalId}`);
  return goalFromFirestore(snapshot);
};

export const createGoal = async (spaceId: string, uid: string, { attempt, ...input }: NewGoalInput): Promise<SavingsGoal> => {
  const [space, linkedAccount] = await Promise.all([getSpace(spaceId), resolveLinkedAccount(spaceId, input.linkedAccountId)]);
  validateGoalInvariants(input, { space, linkedAccount });
  const { ref, createdAt } = newDocument(collection(database, "spaces", spaceId, "goals"), attempt);
  const payload = stripUndefined({ ...input, status: "active" as const, createdBy: uid, createdAt, updatedAt: new Date(), schemaVersion: 2 as const });
  await confirmWrite(setDoc(ref, payload));
  return { id: ref.id, ...payload } as SavingsGoal;
};

export const updateGoal = async (spaceId: string, goalId: string, patch: GoalUpdateInput): Promise<{ id: string }> => {
  const ref = doc(database, "spaces", spaceId, "goals", goalId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error(`Meta no encontrada: ${goalId}`);
  const existing = goalFromFirestore(snapshot);
  const candidate: GoalCandidate = {
    name: patch.name ?? existing.name,
    targetAmountMinor: patch.targetAmountMinor ?? existing.targetAmountMinor,
    currency: existing.currency,
    targetDate: patch.targetDate !== undefined ? patch.targetDate : existing.targetDate,
    linkedAccountId: patch.linkedAccountId !== undefined ? patch.linkedAccountId : existing.linkedAccountId,
    icon: patch.icon ?? existing.icon,
    color: patch.color ?? existing.color,
  };
  const [space, linkedAccount] = await Promise.all([getSpace(spaceId), resolveLinkedAccount(spaceId, candidate.linkedAccountId)]);
  const linkedAccountChanged = patch.linkedAccountId !== undefined && patch.linkedAccountId !== existing.linkedAccountId;
  validateGoalInvariants(candidate, { space, linkedAccount, newSelections: { linkedAccount: linkedAccountChanged } });
  await confirmWrite(updateDoc(ref, stripUndefined({ ...patch, updatedAt: new Date() })));
  return { id: goalId };
};

export const setGoalStatus = async (spaceId: string, goalId: string, status: GoalStatus): Promise<{ id: string }> => {
  const ref = doc(database, "spaces", spaceId, "goals", goalId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error(`Meta no encontrada: ${goalId}`);
  const existing = goalFromFirestore(snapshot);
  assertValidGoalStatusTransition(existing.status, status);
  await confirmWrite(updateDoc(ref, { status, updatedAt: new Date() }));
  return { id: goalId };
};

export const deleteGoal = async (spaceId: string, goalId: string): Promise<void> => {
  await confirmWrite(deleteDoc(doc(database, "spaces", spaceId, "goals", goalId)));
};
