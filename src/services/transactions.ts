import { database, auth } from "../database";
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
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    endDate: toOptionalDate(data.endDate),
    localTypeTransaction: data.localTypeTransaction,
    dayOfMonth: data.dayOfMonth,
  };
};

export const createTransaction = async (
  transaction: Omit<Transaction, "id">
) => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    transaction.userId = user.uid;
    transaction.endDate = transaction.endDate ?? null;
    transaction.dayOfMonth = transaction.dayOfMonth ?? null;

    const docRef = await addDoc(
      collection(database, "transactions"),
      transaction
    );

    const newTransaction = {
      id: docRef.id,
      ...transaction,
    };

    return newTransaction;
  } catch (error) {
    throw error;
  }
};

export const getUserTransactions = async (): Promise<Transaction[]> => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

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
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    transaction.endDate = transaction.endDate ?? null;
    transaction.dayOfMonth = transaction.dayOfMonth ?? null;

    const transactionRef = doc(database, "transactions", transactionId);
    await updateDoc(transactionRef, {
      ...transaction,
      updatedAt: new Date(),
    });
    return transaction;
  } catch (error) {
    console.error("Error al actualizar la transacción:", error);
    throw error;
  }
};

export const deleteTransaction = async (transactionId: string) => {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");
    const transactionRef = doc(database, "transactions", transactionId);
    await deleteDoc(transactionRef);
  } catch (error) {
    throw error;
  }
};
