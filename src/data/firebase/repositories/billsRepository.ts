import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import { Bill, RecurrenceRule } from "../../../models/Bill";
import {
  BillCandidate,
  BillInvariantContext,
  validateBillInvariants,
} from "../../../features/bills/billInvariants";
import { billFromFirestore } from "../converters/bill";
import { getAccount } from "./accountsRepository";
import { getSpaceCategory } from "./spaceCategoriesRepository";
import { getSpace } from "./spacesRepository";

export interface NewBillInput {
  name: string;
  defaultAmountMinor: number;
  currency: CurrencyCode;
  categoryId: string;
  defaultAccountId?: string | null;
  recurrence: RecurrenceRule | null;
  reminderOffsetsDays: number[];
  timezone: string;
  note?: string;
}

export interface BillUpdateInput {
  name?: string;
  defaultAmountMinor?: number;
  categoryId?: string;
  defaultAccountId?: string | null;
  recurrence?: RecurrenceRule | null;
  reminderOffsetsDays?: number[];
  active?: boolean;
  note?: string;
}

const resolveReferences = async (spaceId: string, candidate: BillCandidate) => {
  const [category, account] = await Promise.all([
    getSpaceCategory(spaceId, candidate.categoryId),
    candidate.defaultAccountId ? getAccount(spaceId, candidate.defaultAccountId) : null,
  ]);
  return { category, account };
};

export const listBills = async (spaceId: string): Promise<Bill[]> => {
  const q = query(collection(database, "spaces", spaceId, "bills"), orderBy("name", "asc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(billFromFirestore);
};

export const getBill = async (spaceId: string, billId: string): Promise<Bill> => {
  const snapshot = await getDoc(doc(database, "spaces", spaceId, "bills", billId));
  if (!snapshot.exists()) {
    throw new Error(`Obligación no encontrada: ${billId}`);
  }
  return billFromFirestore(snapshot);
};

// Toda obligación nace activa (`active: true`); desactivarla es una
// actualización explícita (`updateBill({ active: false })`), mismo criterio
// que `archivedAt` en accounts pero con el campo que el plan §9 fija para
// Bill.
// Firestore rejects `undefined` at any depth, and a rule only has the day its frequency uses.
const toRecurrenceData = (recurrence: RecurrenceRule | null | undefined) => recurrence && stripUndefined(recurrence);

export const createBill = async (
  spaceId: string,
  uid: string,
  input: NewBillInput
): Promise<Bill> => {
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, input);
  validateBillInvariants(input, { space, ...references });

  const now = new Date();
  const payload = stripUndefined({
    ...input,
    recurrence: toRecurrenceData(input.recurrence),
    active: true,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2 as const,
  });

  const docRef = await addDoc(collection(database, "spaces", spaceId, "bills"), payload);
  return { id: docRef.id, ...payload } as Bill;
};

export const updateBill = async (
  spaceId: string,
  billId: string,
  patch: BillUpdateInput
): Promise<{ id: string }> => {
  const billRef = doc(database, "spaces", spaceId, "bills", billId);
  const snapshot = await getDoc(billRef);
  if (!snapshot.exists()) {
    throw new Error(`Obligación no encontrada: ${billId}`);
  }
  const existing = billFromFirestore(snapshot);

  const candidate: BillCandidate = {
    defaultAmountMinor: patch.defaultAmountMinor ?? existing.defaultAmountMinor,
    currency: existing.currency,
    categoryId: patch.categoryId ?? existing.categoryId,
    defaultAccountId:
      patch.defaultAccountId !== undefined ? patch.defaultAccountId : existing.defaultAccountId,
  };
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, candidate);
  const context: BillInvariantContext = {
    space,
    ...references,
    newSelections: {
      category: patch.categoryId !== undefined,
      account: patch.defaultAccountId !== undefined,
    },
  };
  validateBillInvariants(candidate, context);

  const payload = stripUndefined({ ...patch, recurrence: toRecurrenceData(patch.recurrence), updatedAt: new Date() });
  await updateDoc(billRef, payload);
  return { id: billId };
};
