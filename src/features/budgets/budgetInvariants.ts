import { CurrencyCode, isSafeAmountMinor } from "../../domain/money";
import { BudgetScope } from "../../models/Budget";
import { Space } from "../../models/Space";
import { SpaceCategory } from "../../models/SpaceCategory";

export interface BudgetCandidate {
  periodKey: string;
  scope: BudgetScope;
  categoryId?: string;
  limitMinor: number;
  currency: CurrencyCode;
}

export interface BudgetNewSelections {
  category?: boolean;
}

export interface BudgetInvariantContext {
  space: Pick<Space, "baseCurrency">;
  category?: Pick<SpaceCategory, "type" | "archivedAt"> | null;
  // Mismo criterio que RecurringRuleInvariantContext.newSelections
  // (features/recurrence/recurringRuleInvariants.ts): categoryId es
  // inmutable en un Budget ya creado (nunca forma parte de
  // BudgetUpdateInput), así que updateBudget siempre pasa
  // { category: false } — revalidar un presupuesto existente no debe
  // rechazarlo solo porque su categoría se archivó DESPUÉS de crearlo
  // (plan §9.1: archivada se puede leer en históricos, pero no
  // seleccionar en registros nuevos; una edición no es un registro nuevo).
  newSelections?: BudgetNewSelections;
}

const isNewCategorySelection = (context: BudgetInvariantContext): boolean =>
  context.newSelections?.category ?? true;

export const validateBudgetInvariants = (
  candidate: BudgetCandidate,
  context: BudgetInvariantContext
): void => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(candidate.periodKey)) {
    throw new Error(
      `Código de periodo inválido: "${candidate.periodKey}". Debe tener formato YYYY-MM.`
    );
  }

  if (!isSafeAmountMinor(candidate.limitMinor)) {
    throw new Error(
      `Límite inválido: ${candidate.limitMinor}. Debe ser un entero mayor que cero.`
    );
  }

  if (candidate.currency !== context.space.baseCurrency) {
    throw new Error(
      `Moneda inválida: "${candidate.currency}". Debe coincidir con la moneda del espacio ("${context.space.baseCurrency}"), v1 no admite multi-moneda.`
    );
  }

  if (candidate.scope === "category") {
    if (!candidate.categoryId) {
      throw new Error(`El alcance por categoría requiere categoryId.`);
    }
    if (!context.category) {
      throw new Error(`Categoría no resuelta para categoryId "${candidate.categoryId}".`);
    }
    if (isNewCategorySelection(context) && context.category.archivedAt) {
      throw new Error(
        `La categoría "${candidate.categoryId}" está archivada y no se puede seleccionar en un registro nuevo.`
      );
    }
    if (context.category.type !== "expense") {
      throw new Error(
        `La categoría "${candidate.categoryId}" es de tipo "${context.category.type}" y debe ser de tipo "expense".`
      );
    }
  }

  if (candidate.scope === "total" && candidate.categoryId !== undefined) {
    throw new Error(`El alcance total no admite categoryId porque sería ambiguo.`);
  }
};
