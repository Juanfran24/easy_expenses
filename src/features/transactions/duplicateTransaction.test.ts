import { FinanceTransaction } from "../../models/FinanceTransaction";
import { buildDuplicateTransactionDraft } from "./duplicateTransaction";

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-01"),
  accountId: "acc-1",
  categoryId: "cat-1",
  payee: "Éxito",
  note: "Mercado semanal",
  costNature: "variable",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

describe("buildDuplicateTransactionDraft", () => {
  const now = new Date("2026-08-13T10:00:00");

  it("copia monto, cuenta, categoría, nota y comercio del original", () => {
    const original = makeTransaction();
    const draft = buildDuplicateTransactionDraft(original, now);

    expect(draft.amountMinor).toBe(10_000);
    expect(draft.accountId).toBe("acc-1");
    expect(draft.categoryId).toBe("cat-1");
    expect(draft.payee).toBe("Éxito");
    expect(draft.note).toBe("Mercado semanal");
    expect(draft.costNature).toBe("variable");
    expect(draft.type).toBe("expense");
  });

  it("copia sourceAccountId/destinationAccountId de una transferencia", () => {
    const original = makeTransaction({
      type: "transfer",
      accountId: undefined,
      categoryId: undefined,
      sourceAccountId: "acc-origin",
      destinationAccountId: "acc-dest",
    });
    const draft = buildDuplicateTransactionDraft(original, now);

    expect(draft.type).toBe("transfer");
    expect(draft.sourceAccountId).toBe("acc-origin");
    expect(draft.destinationAccountId).toBe("acc-dest");
  });

  it('resetea occurredAt/createdAt/updatedAt a "now" en vez de conservar la fecha original', () => {
    const original = makeTransaction({ occurredAt: new Date("2020-01-01") });
    const draft = buildDuplicateTransactionDraft(original, now);

    expect(draft.occurredAt).toEqual(now);
    expect(draft.createdAt).toEqual(now);
    expect(draft.updatedAt).toEqual(now);
  });

  it('siempre resulta en status "posted", sin importar el estado del original', () => {
    const draft = buildDuplicateTransactionDraft(makeTransaction({ status: "void" }), now);
    expect(draft.status).toBe("posted");
  });

  // Cierre S-05.7: "duplicar no arrastra el vínculo a la obligación original".
  it("no arrastra billOccurrenceId, recurringOccurrenceId, legacyId ni migratedAt", () => {
    const original = makeTransaction({
      billOccurrenceId: "occ-1",
      recurringOccurrenceId: "rec-1",
      legacyId: "legacy-1",
      migratedAt: new Date("2026-01-01"),
      paidByMemberId: "member-1",
    });

    const draft = buildDuplicateTransactionDraft(original, now);

    expect(draft.billOccurrenceId).toBeUndefined();
    expect(draft.recurringOccurrenceId).toBeUndefined();
    expect(draft.legacyId).toBeUndefined();
    expect(draft.migratedAt).toBeUndefined();
    expect(draft.paidByMemberId).toBeUndefined();
  });

  it("usa la hora actual real por defecto cuando no se pasa `now`", () => {
    const before = Date.now();
    const draft = buildDuplicateTransactionDraft(makeTransaction());
    const after = Date.now();

    expect(draft.occurredAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(draft.occurredAt.getTime()).toBeLessThanOrEqual(after);
  });
});
