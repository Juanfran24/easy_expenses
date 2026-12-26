import { Space } from "../../models/Space";
import {
  assertTransactionTypeNotLocked,
  assertValidStatusTransition,
  TransactionCandidate,
  TransactionInvariantContext,
  validateTransactionInvariants,
} from "./transactionInvariants";

const space: Pick<Space, "baseCurrency"> = { baseCurrency: "COP" };

const activeAccount = { currency: "COP", archivedAt: null };
const archivedAccount = { currency: "COP", archivedAt: new Date("2026-01-01") };
const incomeCategory = { type: "income" as const, archivedAt: null };
const expenseCategory = { type: "expense" as const, archivedAt: null };
const archivedExpenseCategory = {
  type: "expense" as const,
  archivedAt: new Date("2026-01-01"),
};

const income = (overrides: Partial<TransactionCandidate> = {}): TransactionCandidate => ({
  type: "income",
  amountMinor: 10_000,
  currency: "COP",
  accountId: "acc-1",
  categoryId: "cat-income",
  ...overrides,
});

const expense = (overrides: Partial<TransactionCandidate> = {}): TransactionCandidate => ({
  type: "expense",
  amountMinor: 10_000,
  currency: "COP",
  accountId: "acc-1",
  categoryId: "cat-expense",
  ...overrides,
});

const transfer = (overrides: Partial<TransactionCandidate> = {}): TransactionCandidate => ({
  type: "transfer",
  amountMinor: 10_000,
  currency: "COP",
  sourceAccountId: "acc-origin",
  destinationAccountId: "acc-dest",
  ...overrides,
});

describe("validateTransactionInvariants", () => {
  it("acepta un ingreso válido (accountId + categoryId de tipo income)", () => {
    expect(() =>
      validateTransactionInvariants(income(), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).not.toThrow();
  });

  it("acepta un gasto válido (accountId + categoryId de tipo expense)", () => {
    expect(() =>
      validateTransactionInvariants(expense(), {
        space,
        account: activeAccount,
        category: expenseCategory,
      })
    ).not.toThrow();
  });

  it("acepta una transferencia válida entre dos cuentas distintas activas", () => {
    expect(() =>
      validateTransactionInvariants(transfer(), {
        space,
        sourceAccount: activeAccount,
        destinationAccount: activeAccount,
      })
    ).not.toThrow();
  });

  it("rechaza un monto cero", () => {
    expect(() =>
      validateTransactionInvariants(income({ amountMinor: 0 }), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza un monto negativo", () => {
    expect(() =>
      validateTransactionInvariants(income({ amountMinor: -5 }), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza un monto no entero", () => {
    expect(() =>
      validateTransactionInvariants(income({ amountMinor: 10.5 }), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza una moneda distinta a la del espacio (v1 no admite multi-moneda)", () => {
    expect(() =>
      validateTransactionInvariants(income({ currency: "USD" }), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).toThrow(/Moneda inválida/);
  });

  it("rechaza un ingreso sin accountId", () => {
    expect(() =>
      validateTransactionInvariants(income({ accountId: undefined }), {
        space,
        category: incomeCategory,
      })
    ).toThrow(/requiere accountId/);
  });

  it("rechaza un gasto sin categoryId", () => {
    expect(() =>
      validateTransactionInvariants(expense({ categoryId: undefined }), {
        space,
        account: activeAccount,
      })
    ).toThrow(/requiere categoryId/);
  });

  it("rechaza un ingreso con sourceAccountId/destinationAccountId (no acepta origen/destino)", () => {
    expect(() =>
      validateTransactionInvariants(
        income({ sourceAccountId: "acc-x" }),
        { space, account: activeAccount, category: incomeCategory }
      )
    ).toThrow(/no acepta sourceAccountId/);
  });

  it("rechaza un ingreso con categoría archivada (no seleccionable en registro nuevo)", () => {
    expect(() =>
      validateTransactionInvariants(income(), {
        space,
        account: activeAccount,
        category: archivedExpenseCategory,
      })
    ).toThrow(/archivada/);
  });

  it("rechaza un ingreso con cuenta archivada (no seleccionable en registro nuevo)", () => {
    expect(() =>
      validateTransactionInvariants(income(), {
        space,
        account: archivedAccount,
        category: incomeCategory,
      })
    ).toThrow(/archivada/);
  });

  it("permite conservar una cuenta ya archivada cuando no es una selección nueva (edición que no toca accountId)", () => {
    expect(() =>
      validateTransactionInvariants(income(), {
        space,
        account: archivedAccount,
        category: incomeCategory,
        newSelections: { account: false },
      })
    ).not.toThrow();
  });

  it("rechaza cuando la categoría no corresponde al tipo (income con categoría expense)", () => {
    expect(() =>
      validateTransactionInvariants(income(), {
        space,
        account: activeAccount,
        category: expenseCategory,
      })
    ).toThrow(/no corresponde al tipo/);
  });

  it("rechaza cuando la categoría no corresponde al tipo (expense con categoría income)", () => {
    expect(() =>
      validateTransactionInvariants(expense(), {
        space,
        account: activeAccount,
        category: incomeCategory,
      })
    ).toThrow(/no corresponde al tipo/);
  });

  it("rechaza una transferencia con accountId", () => {
    expect(() =>
      validateTransactionInvariants(transfer({ accountId: "acc-1" }), {
        space,
        sourceAccount: activeAccount,
        destinationAccount: activeAccount,
      })
    ).toThrow(/no acepta accountId/);
  });

  it("rechaza una transferencia con categoryId", () => {
    expect(() =>
      validateTransactionInvariants(transfer({ categoryId: "cat-1" }), {
        space,
        sourceAccount: activeAccount,
        destinationAccount: activeAccount,
      })
    ).toThrow(/no acepta accountId ni categoryId/);
  });

  it("rechaza una transferencia sin destinationAccountId", () => {
    expect(() =>
      validateTransactionInvariants(transfer({ destinationAccountId: undefined }), {
        space,
        sourceAccount: activeAccount,
      })
    ).toThrow(/requiere sourceAccountId y destinationAccountId/);
  });

  it("rechaza una transferencia con cuentas origen y destino iguales", () => {
    expect(() =>
      validateTransactionInvariants(
        transfer({ sourceAccountId: "acc-1", destinationAccountId: "acc-1" }),
        { space, sourceAccount: activeAccount, destinationAccount: activeAccount }
      )
    ).toThrow(/cuentas distintas/);
  });

  it("rechaza una transferencia con la cuenta origen archivada", () => {
    expect(() =>
      validateTransactionInvariants(transfer(), {
        space,
        sourceAccount: archivedAccount,
        destinationAccount: activeAccount,
      })
    ).toThrow("La cuenta de origen está archivada. Elige otra.");
  });

  it("rechaza una transferencia entre cuentas de distinta moneda", () => {
    expect(() =>
      validateTransactionInvariants(transfer(), {
        space,
        sourceAccount: { currency: "COP", archivedAt: null },
        destinationAccount: { currency: "USD", archivedAt: null },
      })
    ).toThrow(/compartan moneda/);
  });

  it("rechaza una referencia de cuenta/categoría no resuelta (defensivo, aunque el repositorio ya lance antes)", () => {
    const context: TransactionInvariantContext = { space, account: null, category: incomeCategory };
    expect(() => validateTransactionInvariants(income(), context)).toThrow(/no resuelta/);
  });
});

describe("assertTransactionTypeNotLocked", () => {
  it("permite cambiar el tipo de una transacción sin vínculo a obligación", () => {
    expect(() =>
      assertTransactionTypeNotLocked(
        { type: "expense", billOccurrenceId: undefined, recurringOccurrenceId: undefined },
        "income"
      )
    ).not.toThrow();
  });

  it("permite un patch que no cambia el tipo aunque esté vinculada a una obligación", () => {
    expect(() =>
      assertTransactionTypeNotLocked(
        { type: "expense", billOccurrenceId: "occ-1", recurringOccurrenceId: undefined },
        "expense"
      )
    ).not.toThrow();
  });

  it("rechaza cambiar el tipo de una transacción vinculada a un BillOccurrence", () => {
    expect(() =>
      assertTransactionTypeNotLocked(
        { type: "expense", billOccurrenceId: "occ-1", recurringOccurrenceId: undefined },
        "income"
      )
    ).toThrow(/vinculada a una obligación/);
  });

  it("rechaza cambiar el tipo de una transacción vinculada a una RecurringOccurrence", () => {
    expect(() =>
      assertTransactionTypeNotLocked(
        { type: "expense", billOccurrenceId: undefined, recurringOccurrenceId: "rec-1" },
        "transfer"
      )
    ).toThrow(/vinculada a una obligación/);
  });
});

describe("assertValidStatusTransition", () => {
  it("permite pending -> posted (confirmar)", () => {
    expect(() => assertValidStatusTransition("pending", "posted")).not.toThrow();
  });

  it("permite pending -> void (anular sin publicar)", () => {
    expect(() => assertValidStatusTransition("pending", "void")).not.toThrow();
  });

  it("permite posted -> void (anular)", () => {
    expect(() => assertValidStatusTransition("posted", "void")).not.toThrow();
  });

  it("permite quedarse en el mismo estado (no-op)", () => {
    expect(() => assertValidStatusTransition("posted", "posted")).not.toThrow();
    expect(() => assertValidStatusTransition("pending", "pending")).not.toThrow();
    expect(() => assertValidStatusTransition("void", "void")).not.toThrow();
  });

  it("rechaza posted -> pending (no se puede despublicar)", () => {
    expect(() => assertValidStatusTransition("posted", "pending")).toThrow(
      /No se puede cambiar el estado/
    );
  });

  it("rechaza void -> posted (anular es terminal, sin deshacer en v1)", () => {
    expect(() => assertValidStatusTransition("void", "posted")).toThrow(
      /No se puede cambiar el estado/
    );
  });

  it("rechaza void -> pending", () => {
    expect(() => assertValidStatusTransition("void", "pending")).toThrow(
      /No se puede cambiar el estado/
    );
  });
});
