import { BudgetScope } from "../../models/Budget";

export const buildBudgetId = (
  periodKey: string,
  scope: BudgetScope,
  categoryId?: string
): string =>
  scope === "total" ? `${periodKey}_total` : `${periodKey}_category_${categoryId}`;
