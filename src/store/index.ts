import { create } from "zustand";
import { getUserCategories } from "../services/categories";
import { Category } from "../models/Category";
import { Transaction } from "../models/Transaction";
import { getUserTransactions } from "../services/transactions";
import { Payment } from "../models/Payment";
import { getUserPayments } from "../services/payments";
import { classifyLoadError, LoadErrorInfo } from "../utils";

const DEFAULT_CATEGORIES: Category[] = [
  {
    id: "default-Ingreso-Salario",
    name: "Salario",
    type: "Ingreso",
    icon: "work",
    color: "#37CAA0",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Inversiones",
    name: "Inversiones",
    type: "Ingreso",
    icon: "trending-up",
    color: "#7667F9",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Regalo",
    name: "Regalo",
    type: "Ingreso",
    icon: "card-giftcard",
    color: "#FD5EED",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Otros",
    name: "Otros",
    type: "Ingreso",
    icon: "attach-money",
    color: "#FDA23B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Alimentación",
    name: "Alimentación",
    type: "Gasto",
    icon: "restaurant",
    color: "#FD523B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Transporte",
    name: "Transporte",
    type: "Gasto",
    icon: "directions-car",
    color: "#3BC3FD",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Servicios",
    name: "Servicios",
    type: "Gasto",
    icon: "electric-bolt",
    color: "#FD5EED",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Entretenimiento",
    name: "Entretenimiento",
    type: "Gasto",
    icon: "movie",
    color: "#7667F9",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Salud",
    name: "Salud",
    type: "Gasto",
    icon: "medical-services",
    color: "#FDA23B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Educación",
    name: "Educación",
    type: "Gasto",
    icon: "school",
    color: "#37CAA0",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Otros",
    name: "Otros",
    type: "Gasto",
    icon: "category",
    color: "#3BC3FD",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export interface StoreState {
  currency: string;
  setCurrency: (currency: string) => void;
  transactions: Transaction[];
  transactionsLoading: boolean;
  transactionsError: LoadErrorInfo | null;
  setTransactionList: (transactionList: Transaction[]) => void;
  loadTransactions: () => Promise<void>;
  categories: Category[];
  categoriesLoading: boolean;
  categoriesError: LoadErrorInfo | null;
  setCategories: (categories: Category[]) => void;
  loadCategories: () => Promise<void>;
  payments: Payment[];
  paymentsLoading: boolean;
  paymentsError: LoadErrorInfo | null;
  setPayments: (pyments: Payment[]) => void;
  loadPayments: () => Promise<void>;
  reset: () => void;
}

// Solo los campos de datos, sin acciones: `reset()` usa esto para volver al
// estado inicial sin sobreescribir loadCategories/loadTransactions/
// loadPayments/setCategories/... con stubs. `set(initialState)` (con las
// acciones incluidas) las dejaba rotas para siempre tras el primer logout,
// porque el merge superficial de Zustand no distingue datos de funciones.
const initialData: Pick<
  StoreState,
  | "currency"
  | "transactions"
  | "transactionsLoading"
  | "transactionsError"
  | "categories"
  | "categoriesLoading"
  | "categoriesError"
  | "payments"
  | "paymentsLoading"
  | "paymentsError"
> = {
  currency: "COP",
  transactions: [],
  transactionsLoading: false,
  transactionsError: null,
  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  payments: [],
  paymentsLoading: false,
  paymentsError: null,
};

export const useStore = create<StoreState>((set) => ({
  currency: "COP",
  setCurrency: (currency: string) => set({ currency }),

  categories: [],
  categoriesLoading: false,
  categoriesError: null,
  setCategories: (categories: Category[]) => set({ categories }),

  transactions: [],
  transactionsLoading: false,
  transactionsError: null,
  setTransactionList: (transactions: Transaction[]) =>
    set({ transactions: transactions }),

  loadCategories: async () => {
    set({ categoriesLoading: true, categoriesError: null });
    try {
      const userCategories = await getUserCategories();

      // Solo se agregan las categorías por defecto que el usuario no tenga
      // ya creadas (mismo nombre+tipo); las categorías reales del usuario
      // siempre se conservan con su id verdadero de Firestore.
      const missingDefaults = DEFAULT_CATEGORIES.filter(
        (defCat) =>
          !userCategories.some(
            (userCat) =>
              userCat.name === defCat.name && userCat.type === defCat.type
          )
      );

      set({
        categories: [...missingDefaults, ...userCategories],
        categoriesLoading: false,
      });
    } catch (error) {
      set({ categoriesError: classifyLoadError(error), categoriesLoading: false });
    }
  },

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
