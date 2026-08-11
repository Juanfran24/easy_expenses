import { database } from "../database";
import { collection, addDoc, query, where, orderBy, getDocs, doc, updateDoc, deleteDoc, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import { Payment } from "../models/Payment";
import { toDate, toOptionalDate } from "../utils";
import { requireAuthUser, stripUndefined } from "./helpers";

const mapPayment = (snapshot: QueryDocumentSnapshot<DocumentData>): Payment => {
    const data = snapshot.data();
    return {
        id: snapshot.id,
        name: data.name,
        amount: data.amount,
        expirationDate: toDate(data.expirationDate),
        paymentSources: data.paymentSources,
        categories: data.categories,
        alertDaysBefore: data.alertDaysBefore,
        userId: data.userId,
        createdAt: toOptionalDate(data.createdAt) ?? undefined,
        updatedAt: toOptionalDate(data.updatedAt) ?? undefined,
        isPaid: data.isPaid,
        paidDate: toOptionalDate(data.paidDate),
    };
};

export const createPayment = async (payment: Omit<Payment, "id">) => {
    try{
        const user = requireAuthUser();
        const now = new Date();

        const payload = stripUndefined({
            ...payment,
            userId: user.uid,
            isPaid: payment.isPaid ?? false,
            paidDate: payment.paidDate ?? null,
            createdAt: now,
            updatedAt: now,
        });

        const docRef = await addDoc(collection(database, "payments"), payload);
        return { id: docRef.id, ...payload };
    }catch (error) {
        throw error;
    }
}

export const getUserPayments = async (): Promise<Payment[]> => {
    try {
        const user = requireAuthUser();

        const q = query(collection(database, "payments"), where("userId", "==", user.uid), orderBy("expirationDate", "asc"));
        const querySnapshot = await getDocs(q);
        const payments: Payment[] = querySnapshot.docs.map(mapPayment);
        return payments;

    } catch (error) {
        throw error;
    }
}

export const updatePayment = async (paymentId: string, payment: Partial<Payment>) => {
    try {
        requireAuthUser();

        // S-02.5: antes forzaba `paidDate` a null cuando el caller no lo
        // incluía en `payment` (`?? null`), así que CUALQUIER actualización
        // -incluida solo editar el nombre- limpiaba la fecha de pago.
        // stripUndefined ya distingue "omitido" (preserva el valor existente)
        // de "null explícito" (lo limpia); no hace falta este default.
        const payload = stripUndefined({
            ...payment,
            updatedAt: new Date(),
        });

        const paymentRef = doc(database, "payments", paymentId);
        await updateDoc(paymentRef, payload);
        return { id: paymentId, ...payload };
    } catch (error) {
        console.error("Error al actualizar el pago:", error);
        throw error;
    }
}

export const deletePayment = async (paymentId: string) => {
    try {
        requireAuthUser();
        const paymentRef = doc(database, "payments", paymentId);
        await deleteDoc(paymentRef);
    } catch (error) {
        throw error;
    }
}

export const markAsPaid = async (paymentId: string, isPaid: boolean) =>
    updatePayment(paymentId, { isPaid, paidDate: isPaid ? new Date() : null });
