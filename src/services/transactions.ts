import { database } from "../database";
import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import { Transaction } from "../models/Transaction";
import { toDate, toOptionalDate } from "../utils";
import { requireAuthUser, stripUndefined } from "./helpers";

const mapTransaction = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): Transaction => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: data.name,
    amount: data.amount,
    description: data.description,
    date: toDate(data.date),
    category: data.category,
    type: data.type,
    paymentMethod: data.paymentMethod,
    userId: data.userId,
    createdAt: toOptionalDate(data.createdAt) ?? undefined,
    updatedAt: toOptionalDate(data.updatedAt) ?? undefined,
    endDate: toOptionalDate(data.endDate),
    localTypeTransaction: data.localTypeTransaction,
    dayOfMonth: data.dayOfMonth,
  };
};

export const createTransaction = async (
  transaction: Omit<Transaction, "id">
) => {
  try {
    const user = requireAuthUser();
    const now = new Date();

    const payload = stripUndefined({
      ...transaction,
      userId: user.uid,
      endDate: transaction.endDate ?? null,
      dayOfMonth: transaction.dayOfMonth ?? null,
      createdAt: now,
      updatedAt: now,
    });

    const docRef = await addDoc(collection(database, "transactions"), payload);

    return { id: docRef.id, ...payload };
  } catch (error) {
    throw error;
  }
};

export const getUserTransactions = async (): Promise<Transaction[]> => {
  try {
    const user = requireAuthUser();

    const q = query(
      collection(database, "transactions"),
      where("userId", "==", user.uid),
      orderBy("date", "desc")
    );
    const querySnapshot = await getDocs(q);
    const transactions: Transaction[] = querySnapshot.docs.map(mapTransaction);
    return transactions;
  } catch (error) {
    throw error;
  }
};

export const updateTransaction = async (
  transactionId: string,
  transaction: Partial<Transaction>
) => {
  try {
    requireAuthUser();

    const payload = stripUndefined({
      ...transaction,
      endDate: transaction.endDate ?? null,
      dayOfMonth: transaction.dayOfMonth ?? null,
      updatedAt: new Date(),
    });

    const transactionRef = doc(database, "transactions", transactionId);
    await updateDoc(transactionRef, payload);

    return { id: transactionId, ...payload };
  } catch (error) {
    console.error("Error al actualizar la transacción:", error);
    throw error;
  }
};

export const deleteTransaction = async (transactionId: string) => {
  try {
    requireAuthUser();
    const transactionRef = doc(database, "transactions", transactionId);
    await deleteDoc(transactionRef);
  } catch (error) {
    throw error;
  }
};
