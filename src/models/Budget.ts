import { CurrencyCode } from "../domain/money";

export type BudgetScope = "total" | "category";

export interface Budget {
  id: string;
  periodKey: string; // "YYYY-MM" en la zona horaria del ESPACIO, no del dispositivo
  scope: BudgetScope;
  categoryId?: string; // presente si y solo si scope === "category"
  limitMinor: number;
  currency: CurrencyCode;
  repeatsMonthly: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

export type SerializedBudget = Omit<Budget, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

export const serializeBudget = (budget: Budget): SerializedBudget => ({
  ...budget,
  createdAt: budget.createdAt.toISOString(),
  updatedAt: budget.updatedAt.toISOString(),
});

export const deserializeBudget = (budget: SerializedBudget): Budget => ({
  ...budget,
  createdAt: new Date(budget.createdAt),
  updatedAt: new Date(budget.updatedAt),
});
