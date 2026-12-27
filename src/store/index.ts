import { create } from "zustand";
import { Transaction } from "../models/Transaction";
import { getUserTransactions } from "../services/transactions";
import { Payment } from "../models/Payment";
import { getUserPayments } from "../services/payments";
import { classifyLoadError, LoadErrorInfo } from "../utils";

export interface StoreState {
  currency: string;
  setCurrency: (currency: string) => void;
  // S-04.3: único dato de Space que vive en Zustand (plan §11: "Mantener
  // Zustand para activeSpaceId..."). El documento Space en sí (nombre,
  // moneda, timezone) es estado remoto y vive en React Query
  // (useUserSpaces), no aquí.
  activeSpaceId: string | null;
  setActiveSpaceId: (spaceId: string | null) => void;
  periodKey: string | null;
  setPeriodKey: (periodKey: string | null) => void;
  transactions: Transaction[];
  transactionsLoading: boolean;
  transactionsError: LoadErrorInfo | null;
  setTransactionList: (transactionList: Transaction[]) => void;
  loadTransactions: () => Promise<void>;
  payments: Payment[];
  paymentsLoading: boolean;
  paymentsError: LoadErrorInfo | null;
  setPayments: (pyments: Payment[]) => void;
  loadPayments: () => Promise<void>;
  reset: () => void;
}

// Solo los campos de datos, sin acciones: `reset()` usa esto para volver al
// estado inicial sin sobreescribir loadTransactions/loadPayments/
// setTransactionList/... con stubs. `set(initialState)` (con las acciones
// incluidas) las dejaba rotas para siempre tras el primer logout, porque el
// merge superficial de Zustand no distingue datos de funciones.
const initialData: Pick<
  StoreState,
  | "currency"
  | "activeSpaceId"
  | "periodKey"
  | "transactions"
  | "transactionsLoading"
  | "transactionsError"
  | "payments"
  | "paymentsLoading"
  | "paymentsError"
> = {
  currency: "COP",
  activeSpaceId: null,
  periodKey: null,
  transactions: [],
  transactionsLoading: false,
  transactionsError: null,
  payments: [],
  paymentsLoading: false,
  paymentsError: null,
};

export const useStore = create<StoreState>((set) => ({
  currency: "COP",
  setCurrency: (currency: string) => set({ currency }),

  activeSpaceId: null,
  setActiveSpaceId: (activeSpaceId: string | null) => set({ activeSpaceId }),

  periodKey: null,
  setPeriodKey: (periodKey: string | null) => set({ periodKey }),

  transactions: [],
  transactionsLoading: false,
  transactionsError: null,
  setTransactionList: (transactions: Transaction[]) =>
    set({ transactions: transactions }),

  loadTransactions: async () => {
    set({ transactionsLoading: true, transactionsError: null });
    try {
      const transactions = await getUserTransactions();
      set({ transactions, transactionsLoading: false });
    } catch (error) {
      set({
        transactionsError: classifyLoadError(error),
        transactionsLoading: false,
      });
    }
  },

  payments: [],
  paymentsLoading: false,
  paymentsError: null,
  setPayments: (payments: Payment[]) => set({ payments }),
  loadPayments: async () => {
    set({ paymentsLoading: true, paymentsError: null });
    try {
      const pyments = await getUserPayments();
      set({ payments: pyments, paymentsLoading: false });
    } catch (error) {
      set({ paymentsError: classifyLoadError(error), paymentsLoading: false });
    }
  },

  reset: () => set(initialData),
}));
