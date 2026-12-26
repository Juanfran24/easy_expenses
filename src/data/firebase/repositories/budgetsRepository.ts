import {
  collection,
  doc,
  getDoc,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import {
  BudgetCandidate,
  validateBudgetInvariants,
} from "../../../features/budgets/budgetInvariants";
import { buildBudgetId } from "../../../features/budgets/budgetId";
import { Budget, BudgetScope } from "../../../models/Budget";
import { stripUndefined } from "../../../services/helpers";
import { budgetFromFirestore } from "../converters/budget";
import { confirmWrite, listFromServer, WriteAttempt } from "../documentAccess";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

export interface NewBudgetInput {
  periodKey: string;
  scope: BudgetScope;
  categoryId?: string;
  limitMinor: number;
  currency: CurrencyCode;
  attempt?: WriteAttempt;
}

export interface BudgetUpdateInput {
  limitMinor?: number;
}

const resolveCategory = async (
  spaceId: string,
  candidate: Pick<BudgetCandidate, "scope" | "categoryId">
) =>
  candidate.scope === "category" && candidate.categoryId
    ? getSpaceCategory(spaceId, candidate.categoryId)
    : undefined;

export const listBudgets = async (spaceId: string): Promise<Budget[]> => {
  const q = query(
    collection(database, "spaces", spaceId, "budgets"),
    orderBy("periodKey", "desc")
  );
  return listFromServer(q, budgetFromFirestore);
};

export const getBudget = async (
  spaceId: string,
  budgetId: string
): Promise<Budget> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "budgets", budgetId));
  if (!snapshot.exists()) {
    throw new Error(`Presupuesto no encontrado: ${budgetId}`);
  }
  return budgetFromFirestore(snapshot);
};

export const createBudget = async (
  spaceId: string,
  uid: string,
  { attempt = {}, ...input }: NewBudgetInput
): Promise<Budget> => {
  const space = await getSpace(spaceId);
  const category = await resolveCategory(spaceId, input);
  validateBudgetInvariants(input, { space, category });

  const budgetId = buildBudgetId(input.periodKey, input.scope, input.categoryId);
  const ref = doc(database, "spaces", spaceId, "budgets", budgetId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const saved = attempt.createdAt ? budgetFromFirestore(existing) : null;
    // Un intento anterior sin confirmar pudo llegar: su propio presupuesto no es un duplicado.
    if (saved?.createdBy !== uid || saved.createdAt.getTime() !== attempt.createdAt?.getTime()) {
      throw new Error(
        `Ya existe un presupuesto para el periodo "${input.periodKey}" y este alcance.`
      );
    }
  }

  const createdAt = attempt.createdAt ??= new Date();
  const payload = stripUndefined({
    ...input,
    // Sin uso en la app, pero las reglas lo exigen al crear.
    repeatsMonthly: false,
    createdBy: uid,
    createdAt,
    updatedAt: new Date(),
    schemaVersion: 2 as const,
  });

  await confirmWrite(setDoc(ref, payload));
  return { id: budgetId, ...payload } as Budget;
};

export const updateBudget = async (
  spaceId: string,
  budgetId: string,
  patch: BudgetUpdateInput
): Promise<{ id: string }> => {
  const ref = doc(database, "spaces", spaceId, "budgets", budgetId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    throw new Error(`Presupuesto no encontrado: ${budgetId}`);
  }
  const existing = budgetFromFirestore(snapshot);
  const candidate: BudgetCandidate = {
    periodKey: existing.periodKey,
    scope: existing.scope,
    categoryId: existing.categoryId,
    limitMinor: patch.limitMinor ?? existing.limitMinor,
    currency: existing.currency,
  };
  const space = await getSpace(spaceId);
  const category = await resolveCategory(spaceId, candidate);
  // categoryId nunca cambia en un update (no forma parte de
  // BudgetUpdateInput): la categoría ya vinculada nunca es una "nueva
  // selección", así que una edición no se bloquea solo porque esa
  // categoría se archivó después de crear el presupuesto.
  validateBudgetInvariants(candidate, {
    space,
    category,
    newSelections: { category: false },
  });

  const payload = stripUndefined({ ...patch, updatedAt: new Date() });
  await confirmWrite(updateDoc(ref, payload));
  return { id: budgetId };
};
