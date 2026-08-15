import { addDoc, collection, doc, getDoc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import { RecurrenceRule } from "../../../models/Bill";
import { RecurringRule, RecurringRuleType } from "../../../models/RecurringRule";
import {
  RecurringRuleCandidate,
  RecurringRuleInvariantContext,
  validateRecurringRuleInvariants,
} from "../../../features/recurrence/recurringRuleInvariants";
import { recurringRuleFromFirestore } from "../converters/recurringRule";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

// Mismo patrón que billsRepository.ts (S-06.1): repositorio de escritura de
// `spaces/{spaceId}/recurringRules` (plan §9/§8.4/§10), sin hooks de React
// Query todavía — no hay pantalla que cree/edite un RecurringRule en S-07.1
// (mismo criterio que S-06.1 dejó bills/billOccurrences sin hook hasta
// S-06.3), pero SÍ tiene un consumidor real ya en esta sesión:
// features/recurrence/materializeRecurringOccurrences.ts lee `listRecurringRules`.
export interface NewRecurringRuleInput {
  type: RecurringRuleType;
  amountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  accountId: string;
  payee?: string;
  note?: string;
  recurrence: RecurrenceRule;
  timezone: string;
}

export interface RecurringRuleUpdateInput {
  amountMinor?: number;
  categoryId?: string;
  accountId?: string;
  payee?: string;
  note?: string;
  recurrence?: RecurrenceRule;
  active?: boolean;
}

const resolveReferences = async (spaceId: string, candidate: RecurringRuleCandidate) => {
  const [category, account] = await Promise.all([
    getSpaceCategory(spaceId, candidate.categoryId),
    getAccount(spaceId, candidate.accountId),
  ]);
  return { category, account };
};

export const listRecurringRules = async (spaceId: string): Promise<RecurringRule[]> => {
  const q = query(collection(database, "spaces", spaceId, "recurringRules"), orderBy("createdAt", "asc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(recurringRuleFromFirestore);
};

export const getRecurringRule = async (spaceId: string, ruleId: string): Promise<RecurringRule> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "recurringRules", ruleId));
  if (!snapshot.exists()) {
    throw new Error(`Regla recurrente no encontrada: ${ruleId}`);
  }
  return recurringRuleFromFirestore(snapshot);
};

// Toda regla nace activa, mismo criterio que createBill.
export const createRecurringRule = async (
  spaceId: string,
  uid: string,
  input: NewRecurringRuleInput
): Promise<RecurringRule> => {
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, input);
  validateRecurringRuleInvariants(input, { space, ...references });

  const now = new Date();
  const payload = stripUndefined({
    ...input,
    active: true,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2 as const,
  });

  const docRef = await addDoc(collection(database, "spaces", spaceId, "recurringRules"), payload);
  return { id: docRef.id, ...payload } as RecurringRule;
};

export const updateRecurringRule = async (
  spaceId: string,
  ruleId: string,
  patch: RecurringRuleUpdateInput
): Promise<{ id: string }> => {
  const ruleRef = doc(database, "spaces", spaceId, "recurringRules", ruleId);
  const snapshot = await getDoc(ruleRef);
  if (!snapshot.exists()) {
    throw new Error(`Regla recurrente no encontrada: ${ruleId}`);
  }
  const existing = recurringRuleFromFirestore(snapshot);

  const candidate: RecurringRuleCandidate = {
    type: existing.type,
    amountMinor: patch.amountMinor ?? existing.amountMinor,
    currency: existing.currency,
    categoryId: patch.categoryId ?? existing.categoryId,
    accountId: patch.accountId ?? existing.accountId,
  };
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, candidate);
  const context: RecurringRuleInvariantContext = {
    space,
    ...references,
    newSelections: {
      category: patch.categoryId !== undefined,
      account: patch.accountId !== undefined,
    },
  };
  validateRecurringRuleInvariants(candidate, context);

  const payload = stripUndefined({ ...patch, updatedAt: new Date() });
  await updateDoc(ruleRef, payload);
  return { id: ruleId };
};
