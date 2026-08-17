import { Space } from "../../models/Space";
import { BudgetCandidate, validateBudgetInvariants } from "./budgetInvariants";

const space: Pick<Space, "baseCurrency"> = { baseCurrency: "COP" };
const expenseCategory = { type: "expense" as const, archivedAt: null };
const incomeCategory = { type: "income" as const, archivedAt: null };
const archivedExpenseCategory = {
  type: "expense" as const,
  archivedAt: new Date("2026-01-01"),
};

const budget = (overrides: Partial<BudgetCandidate> = {}): BudgetCandidate => ({
  periodKey: "2026-08",
  scope: "total",
  limitMinor: 500_000,
  currency: "COP",
  ...overrides,
});

describe("validateBudgetInvariants", () => {
  it("acepta un presupuesto total válido", () => {
    expect(() => validateBudgetInvariants(budget(), { space })).not.toThrow();
  });

  it("acepta un presupuesto válido para una categoría de gasto", () => {
    expect(() =>
      validateBudgetInvariants(
        budget({ scope: "category", categoryId: "cat-1" }),
        { space, category: expenseCategory }
      )
    ).not.toThrow();
  });

  it.each(["2026-13", "26-08", "2026/08", "2026-8", "2026-00"])(
    "rechaza periodKey con formato inválido: %s",
    (periodKey) => {
      expect(() =>
        validateBudgetInvariants(budget({ periodKey }), { space })
      ).toThrow(/Código de periodo inválido/);
    }
  );

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rechaza limitMinor no positivo, no entero o no seguro: %s",
    (limitMinor) => {
      expect(() =>
        validateBudgetInvariants(budget({ limitMinor }), { space })
      ).toThrow(/Límite inválido/);
    }
  );

  it("rechaza una moneda distinta a la del espacio", () => {
    expect(() =>
      validateBudgetInvariants(budget({ currency: "USD" }), { space })
    ).toThrow(/Moneda inválida/);
  });

  it("rechaza scope category sin categoryId", () => {
    expect(() =>
      validateBudgetInvariants(budget({ scope: "category" }), {
        space,
        category: expenseCategory,
      })
    ).toThrow(/requiere categoryId/);
  });

  it("rechaza scope total con categoryId presente", () => {
    expect(() =>
      validateBudgetInvariants(budget({ categoryId: "cat-1" }), { space })
    ).toThrow(/no admite categoryId/);
  });

  it("rechaza una categoría no resuelta", () => {
    expect(() =>
      validateBudgetInvariants(
        budget({ scope: "category", categoryId: "cat-1" }),
        { space, category: null }
      )
    ).toThrow(/Categoría no resuelta/);
  });

  it("rechaza una categoría archivada", () => {
    expect(() =>
      validateBudgetInvariants(
        budget({ scope: "category", categoryId: "cat-1" }),
        { space, category: archivedExpenseCategory }
      )
    ).toThrow(/archivada/);
  });

  it("rechaza una categoría cuyo tipo no es expense", () => {
    expect(() =>
      validateBudgetInvariants(
        budget({ scope: "category", categoryId: "cat-1" }),
        { space, category: incomeCategory }
      )
    ).toThrow(/debe ser de tipo "expense"/);
  });

  it("acepta una categoría archivada cuando no es una selección nueva (edición de un presupuesto existente)", () => {
    expect(() =>
      validateBudgetInvariants(
        budget({ scope: "category", categoryId: "cat-1" }),
        { space, category: archivedExpenseCategory, newSelections: { category: false } }
      )
    ).not.toThrow();
  });
});
