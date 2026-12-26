import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { database } from "../../../database";
import { CurrencyCode } from "../../../domain/money";
import { stripUndefined } from "../../../services/helpers";
import { Bill, RecurrenceRule } from "../../../models/Bill";
import type { BillOccurrence } from "../../../models/BillOccurrence";
import {
  BillCandidate,
  BillInvariantContext,
  validateBillInvariants,
} from "../../../features/bills/billInvariants";
import { billFromFirestore } from "../converters/bill";
import { confirmWrite, listFromServer, newDocument, type WriteAttempt } from "../documentAccess";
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
  // `null` borra la nota; omitirla la conserva.
  note?: string | null;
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
  return listFromServer(q, billFromFirestore);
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

const newBillFields = async (spaceId: string, uid: string, input: NewBillInput) => {
  const space = await getSpace(spaceId);
  const references = await resolveReferences(spaceId, input);
  validateBillInvariants(input, { space, ...references });

  return stripUndefined({
    ...input,
    recurrence: toRecurrenceData(input.recurrence),
    active: true,
    createdBy: uid,
    updatedAt: new Date(),
    schemaVersion: 2 as const,
  });
};

export const createBill = async (
  spaceId: string,
  uid: string,
  input: NewBillInput
): Promise<Bill> => {
  const fields = await newBillFields(spaceId, uid, input);
  const payload = { ...fields, createdAt: fields.updatedAt };
  const docRef = await confirmWrite(addDoc(collection(database, "spaces", spaceId, "bills"), payload));
  return { id: docRef.id, ...payload } as Bill;
};

export interface NewBillWithFirstOccurrence {
  bill: NewBillInput;
  dueAt: Date;
  attempt: WriteAttempt;
}

// El pago y su primera cuota se guardan juntos o no se guardan, y repetir el
// mismo intento escribe los mismos dos documentos.
export const createBillWithFirstOccurrence = async (
  spaceId: string,
  uid: string,
  { bill: input, dueAt, attempt }: NewBillWithFirstOccurrence
): Promise<{ bill: Bill; occurrence: BillOccurrence }> => {
  const fields = await newBillFields(spaceId, uid, input);
  const { ref: billRef, createdAt } = newDocument(collection(database, "spaces", spaceId, "bills"), attempt);
  // Sin la fecha en el id: la persona puede cambiarla antes de reintentar.
  const occurrenceRef = doc(database, "spaces", spaceId, "billOccurrences", `${billRef.id}_first`);
  const billPayload = { ...fields, createdAt };
  const occurrencePayload = {
    billId: billRef.id,
    dueAt,
    amountMinor: input.defaultAmountMinor,
    status: "scheduled" as const,
    createdAt,
    updatedAt: fields.updatedAt,
    schemaVersion: 2 as const,
  };

  const batch = writeBatch(database);
  batch.set(billRef, billPayload);
  batch.set(occurrenceRef, occurrencePayload);
  await confirmWrite(batch.commit());
  return {
    bill: { id: billRef.id, ...billPayload } as Bill,
    occurrence: { id: occurrenceRef.id, ...occurrencePayload },
  };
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
      category: candidate.categoryId !== existing.categoryId,
      account: (candidate.defaultAccountId ?? null) !== (existing.defaultAccountId ?? null),
    },
  };
  validateBillInvariants(candidate, context);

  const payload: Record<string, unknown> = stripUndefined({
    ...patch,
    recurrence: toRecurrenceData(patch.recurrence),
    updatedAt: new Date(),
  });
  if (patch.note === null) payload.note = deleteField();
  await confirmWrite(updateDoc(billRef, payload));
  return { id: billId };
};
