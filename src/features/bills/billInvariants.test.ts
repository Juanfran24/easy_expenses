import { Space } from "../../models/Space";
import {
  assertSingleLinkedTransaction,
  assertValidBillOccurrenceStatusTransition,
  BillCandidate,
  deriveBillOccurrenceEffectiveStatus,
  validateBillInvariants,
} from "./billInvariants";

const space: Pick<Space, "baseCurrency"> = { baseCurrency: "COP" };

const activeAccount = { name: "Nequi", currency: "COP", archivedAt: null };
const archivedAccount = { name: "Nequi", currency: "COP", archivedAt: new Date("2026-01-01") };
const expenseCategory = { name: "Servicios", type: "expense" as const, archivedAt: null };
const incomeCategory = { name: "Salario", type: "income" as const, archivedAt: null };
const archivedExpenseCategory = {
  name: "Servicios",
  type: "expense" as const,
  archivedAt: new Date("2026-01-01"),
};

const bill = (overrides: Partial<BillCandidate> = {}): BillCandidate => ({
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-expense",
  ...overrides,
});

describe("validateBillInvariants", () => {
  it("acepta una obligación válida sin cuenta predeterminada", () => {
    expect(() =>
      validateBillInvariants(bill(), { space, category: expenseCategory })
    ).not.toThrow();
  });

  it("acepta una obligación válida con cuenta predeterminada activa", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAccountId: "acc-1" }), {
        space,
        category: expenseCategory,
        account: activeAccount,
      })
    ).not.toThrow();
  });

  it("rechaza un monto cero", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAmountMinor: 0 }), {
        space,
        category: expenseCategory,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza un monto no entero", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAmountMinor: 10.5 }), {
        space,
        category: expenseCategory,
      })
    ).toThrow(/Monto inválido/);
  });

  it("rechaza una moneda distinta a la del espacio (v1 no admite multi-moneda)", () => {
    expect(() =>
      validateBillInvariants(bill({ currency: "USD" }), {
        space,
        category: expenseCategory,
      })
    ).toThrow(/Moneda inválida/);
  });

  it("rechaza una categoría no resuelta", () => {
    expect(() =>
      validateBillInvariants(bill(), { space, category: null })
    ).toThrow(/Categoría no resuelta/);
  });

  it("rechaza una categoría de tipo income (plan §8.3: requiere categoría de gasto)", () => {
    expect(() =>
      validateBillInvariants(bill(), { space, category: incomeCategory })
    ).toThrow(/categoría de gasto/);
  });

  it("rechaza una categoría archivada en una selección nueva", () => {
    expect(() =>
      validateBillInvariants(bill(), { space, category: archivedExpenseCategory })
    ).toThrow("La categoría Servicios está archivada. Edita el pago y elige otra.");
  });

  it("acepta una categoría archivada cuando ya estaba asignada (no es una selección nueva)", () => {
    expect(() =>
      validateBillInvariants(bill(), {
        space,
        category: archivedExpenseCategory,
        newSelections: { category: false },
      })
    ).not.toThrow();
  });

  it("rechaza defaultAccountId sin cuenta resuelta", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAccountId: "acc-1" }), {
        space,
        category: expenseCategory,
        account: null,
      })
    ).toThrow(/Cuenta no resuelta/);
  });

  it("rechaza una cuenta predeterminada archivada en una selección nueva", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAccountId: "acc-1" }), {
        space,
        category: expenseCategory,
        account: archivedAccount,
      })
    ).toThrow("La cuenta Nequi está archivada. Edita el pago y elige otra.");
  });

  it("acepta una cuenta predeterminada archivada cuando ya estaba asignada", () => {
    expect(() =>
      validateBillInvariants(bill({ defaultAccountId: "acc-1" }), {
        space,
        category: expenseCategory,
        account: archivedAccount,
        newSelections: { account: false },
      })
    ).not.toThrow();
  });
});

describe("assertValidBillOccurrenceStatusTransition", () => {
  it("permite scheduled -> paid (pago anticipado o confirmar pago desde due/overdue)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("scheduled", "paid")).not.toThrow();
  });

  it("permite scheduled -> skipped (omitir desde scheduled/due)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("scheduled", "skipped")).not.toThrow();
  });

  it("permite paid -> scheduled (deshacer con confirmación, §8.3)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("paid", "scheduled")).not.toThrow();
  });

  it("permite quedarse en el mismo estado (no-op)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("scheduled", "scheduled")).not.toThrow();
    expect(() => assertValidBillOccurrenceStatusTransition("paid", "paid")).not.toThrow();
    expect(() => assertValidBillOccurrenceStatusTransition("skipped", "skipped")).not.toThrow();
  });

  it("rechaza skipped -> paid (skipped es terminal, el diagrama no dibuja esa salida)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("skipped", "paid")).toThrow(
      /No se puede cambiar el estado/
    );
  });

  it("rechaza skipped -> scheduled", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("skipped", "scheduled")).toThrow(
      /No se puede cambiar el estado/
    );
  });

  it("rechaza paid -> skipped (una obligación pagada no se puede omitir)", () => {
    expect(() => assertValidBillOccurrenceStatusTransition("paid", "skipped")).toThrow(
      /No se puede cambiar el estado/
    );
  });
});

describe("assertSingleLinkedTransaction", () => {
  it("no lanza cuando la ocurrencia no tiene transacción vinculada", () => {
    expect(() => assertSingleLinkedTransaction({ linkedTransactionId: undefined })).not.toThrow();
    expect(() => assertSingleLinkedTransaction({ linkedTransactionId: null })).not.toThrow();
  });

  it("lanza cuando la ocurrencia ya tiene una transacción vinculada", () => {
    expect(() =>
      assertSingleLinkedTransaction({ linkedTransactionId: "tx-1" })
    ).toThrow(/ya tiene una transacción vinculada/);
  });
});

describe("deriveBillOccurrenceEffectiveStatus", () => {
  const timezone = "America/Bogota";

  it("devuelve 'scheduled' cuando dueAt es un día futuro en la zona horaria del espacio", () => {
    const occurrence = { status: "scheduled" as const, dueAt: new Date("2026-09-01T05:00:00Z") };
    const now = new Date("2026-08-13T05:00:00Z");
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone, now)).toBe("scheduled");
  });

  it("devuelve 'due' cuando dueAt cae el mismo día calendario que ahora", () => {
    const occurrence = { status: "scheduled" as const, dueAt: new Date("2026-08-13T15:00:00Z") };
    const now = new Date("2026-08-13T05:00:00Z");
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone, now)).toBe("due");
  });

  it("devuelve 'overdue' cuando dueAt es un día pasado en la zona horaria del espacio", () => {
    const occurrence = { status: "scheduled" as const, dueAt: new Date("2026-08-01T05:00:00Z") };
    const now = new Date("2026-08-13T05:00:00Z");
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone, now)).toBe("overdue");
  });

  it("un día calendario distinto en UTC pero igual en la zona del espacio sigue siendo 'due'", () => {
    // 2026-08-14T02:00:00Z es 13 de agosto en Bogotá (UTC-5); "ahora" cae
    // el 13 de agosto en ambas lecturas. Prueba que la comparación usa la
    // zona horaria del espacio, no getUTCDate/getDate del dispositivo.
    const occurrence = { status: "scheduled" as const, dueAt: new Date("2026-08-14T02:00:00Z") };
    const now = new Date("2026-08-13T20:00:00Z");
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone, now)).toBe("due");
  });

  it("una ocurrencia pagada siempre devuelve 'paid', sin importar dueAt", () => {
    const occurrence = { status: "paid" as const, dueAt: new Date("2020-01-01") };
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone)).toBe("paid");
  });

  it("una ocurrencia omitida siempre devuelve 'skipped', sin importar dueAt", () => {
    const occurrence = { status: "skipped" as const, dueAt: new Date("2099-01-01") };
    expect(deriveBillOccurrenceEffectiveStatus(occurrence, timezone)).toBe("skipped");
  });
});
