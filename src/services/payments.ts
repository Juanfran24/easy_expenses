import { database, auth } from "../database";
import { collection, addDoc, query, where, orderBy, getDocs, doc, updateDoc, deleteDoc, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import { Payment } from "../models/Payment";
import { toDate, toOptionalDate } from "../utils";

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
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
        isPaid: data.isPaid,
        paidDate: toOptionalDate(data.paidDate),
    };
};

export const createPayment = async (payment: Omit<Payment, "id">) => {
    try{
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");

        payment.userId = user.uid;
        payment.isPaid = payment.isPaid ?? false;
        payment.paidDate = payment.paidDate ?? null;
        payment.createdAt = new Date();
        payment.updatedAt = new Date();

        await addDoc(collection(database, "payments"), payment);
        return payment;
    }catch (error) {
        throw error;
    }
}

export const getUserPayments = async (): Promise<Payment[]> => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");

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
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");

        const paymentRef = doc(database, "payments", paymentId);
        await updateDoc(paymentRef, {
            ...payment,
            updatedAt: new Date()
        });
        return payment;
    } catch (error) {
        console.error("Error al actualizar el pago:", error);
        throw error;
    }
}

export const deletePayment = async (paymentId: string) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");
        const paymentRef = doc(database, "payments", paymentId);
        await deleteDoc(paymentRef);
    } catch (error) {
        throw error;
    }
}

export const markAsPaid = async (paymentId: string, isPaid: boolean) => {
    try {
        const user = auth.currentUser;
        if (!user) throw new Error("Usuario no autenticado");
        
        const paymentRef = doc(database, "payments", paymentId);
        await updateDoc(paymentRef, {
            isPaid: isPaid,
            paidDate: isPaid ? new Date() : null,
            updatedAt: new Date()
        });
    } catch (error) {
        console.error("Error al marcar el pago:", error);
        throw error;
    }
}

