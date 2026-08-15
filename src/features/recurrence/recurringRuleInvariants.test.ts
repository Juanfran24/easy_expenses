import { Space } from "../../models/Space";
import {
  assertSingleLinkedRecurringTransaction,
  assertValidRecurringOccurrenceStatusTransition,
  RecurringRuleCandidate,
  validateRecurringRuleInvariants,
} from "./recurringRuleInvariants";

const space: Pick<Space, "baseCurrency"> = { baseCurrency: "COP" };

const activeAccount = { currency: "COP", archivedAt: null };
const archivedAccount = { currency: "COP", archivedAt: new Date("2026-01-01") };
const expenseCategory = { type: "expense" as const, archivedAt: null };
const incomeCategory = { type: "income" as const, archivedAt: null };
const archivedExpenseCategory = {
  type: "expense" as const,
  archivedAt: new Date("2026-01-01"),
};

const recurringRule = (overrides: Partial<RecurringRuleCandidate> = {}): RecurringRuleCandidate => ({
  type: "expense",
  amountMinor: 50_000,
  currency: "COP",
  categoryId: "cat-expense",
  accountId: "acc-1",
  ...overrides,
});

describe("validateRecurringRuleInvariants", () => {
  it("acepta una regla de gasto válida", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: expenseCategory,
        account: activeAccount,
      })
    ).not.toThrow();
  });

  it("acepta una regla de ingreso válida con su categoría de ingreso", () => {
    expect(() =>
      validateRecurringRuleInvariants(
        recurringRule({ type: "income", categoryId: "cat-income" }),
        { space, category: incomeCategory, account: activeAccount }
      )
    ).not.toThrow();
  });

  it("rechaza un monto cero", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule({ amountMinor: 0 }), {
        space,
        category: expenseCategory,
        account: activeAccount,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza una moneda distinta a la del espacio (v1 no admite multi-moneda)", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule({ currency: "USD" }), {
        space,
        category: expenseCategory,
        account: activeAccount,
      })
    ).toThrow(/Moneda inválida/);
  });

  it("rechaza una cuenta no resuelta (a diferencia de Bill, accountId es obligatorio)", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: expenseCategory,
        account: null,
      })
    ).toThrow(/Cuenta no resuelta/);
  });

  it("rechaza una cuenta archivada en una selección nueva", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: expenseCategory,
        account: archivedAccount,
      })
    ).toThrow(/archivada/);
  });

  it("acepta una cuenta archivada cuando ya estaba asignada", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: expenseCategory,
        account: archivedAccount,
        newSelections: { account: false },
      })
    ).not.toThrow();
  });

  it("rechaza una categoría no resuelta", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: null,
        account: activeAccount,
      })
    ).toThrow(/Categoría no resuelta/);
  });

  it("rechaza una categoría cuyo tipo no corresponde al de la regla", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule({ type: "expense" }), {
        space,
        category: incomeCategory,
        account: activeAccount,
      })
    ).toThrow(/no corresponde al tipo de regla/);
  });

  it("rechaza una categoría archivada en una selección nueva", () => {
    expect(() =>
      validateRecurringRuleInvariants(recurringRule(), {
        space,
        category: archivedExpenseCategory,
        account: activeAccount,
      })
    ).toThrow(/archivada/);
  });
});

describe("assertValidRecurringOccurrenceStatusTransition", () => {
  it("permite pending -> confirmed y pending -> skipped", () => {
    expect(() => assertValidRecurringOccurrenceStatusTransition("pending", "confirmed")).not.toThrow();
    expect(() => assertValidRecurringOccurrenceStatusTransition("pending", "skipped")).not.toThrow();
  });

  it("permite quedarse en el mismo estado (no-op)", () => {
    expect(() => assertValidRecurringOccurrenceStatusTransition("pending", "pending")).not.toThrow();
    expect(() => assertValidRecurringOccurrenceStatusTransition("confirmed", "confirmed")).not.toThrow();
    expect(() => assertValidRecurringOccurrenceStatusTransition("skipped", "skipped")).not.toThrow();
  });

  it("rechaza confirmed -> pending y confirmed -> skipped (S-07.2 decide si algún deshacer abre esto)", () => {
    expect(() => assertValidRecurringOccurrenceStatusTransition("confirmed", "pending")).toThrow(
      /No se puede cambiar el estado/
    );
    expect(() => assertValidRecurringOccurrenceStatusTransition("confirmed", "skipped")).toThrow(
      /No se puede cambiar el estado/
    );
  });

  it("rechaza skipped -> pending y skipped -> confirmed (terminal)", () => {
    expect(() => assertValidRecurringOccurrenceStatusTransition("skipped", "pending")).toThrow(
      /No se puede cambiar el estado/
    );
    expect(() => assertValidRecurringOccurrenceStatusTransition("skipped", "confirmed")).toThrow(
      /No se puede cambiar el estado/
    );
  });
});

describe("assertSingleLinkedRecurringTransaction", () => {
  it("no lanza cuando la ocurrencia no tiene transacción vinculada", () => {
    expect(() =>
      assertSingleLinkedRecurringTransaction({ linkedTransactionId: undefined })
    ).not.toThrow();
    expect(() =>
      assertSingleLinkedRecurringTransaction({ linkedTransactionId: null })
    ).not.toThrow();
  });

  it("lanza cuando la ocurrencia ya tiene una transacción vinculada", () => {
    expect(() =>
      assertSingleLinkedRecurringTransaction({ linkedTransactionId: "tx-1" })
    ).toThrow(/ya tiene una transacción vinculada/);
  });
});
