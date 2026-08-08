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
