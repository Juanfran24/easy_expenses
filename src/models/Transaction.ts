export interface Transaction {
  id?: string;
  name: string;
  amount: number;
  description?: string;
  date: Date;
  category: string;
  type: "ingreso" | "gasto";
  paymentMethod: "cash" | "electronic";
  userId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  endDate?: Date | null;
  localTypeTransaction?: "fijo" | "variable";
  dayOfMonth?: number | null;
}

// Versión de Transaction con fechas como string ISO, usada al pasar una
// transacción por parámetros de navegación (React Navigation solo admite
// datos serializables).
export type SerializedTransaction = Omit<
  Transaction,
  "date" | "createdAt" | "updatedAt" | "endDate"
> & {
  date: string;
  createdAt?: string;
  updatedAt?: string;
  endDate?: string | null;
};

export const serializeTransaction = (tx: Transaction): SerializedTransaction => ({
  ...tx,
  date: tx.date instanceof Date ? tx.date.toISOString() : tx.date,
  createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : tx.createdAt,
  updatedAt: tx.updatedAt instanceof Date ? tx.updatedAt.toISOString() : tx.updatedAt,
  endDate: tx.endDate instanceof Date ? tx.endDate.toISOString() : tx.endDate,
});
