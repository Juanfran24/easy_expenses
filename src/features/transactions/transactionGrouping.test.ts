import { FinanceTransaction } from "../../models/FinanceTransaction";
import { groupTransactionsByDate } from "./transactionGrouping";

const TZ = "America/Bogota";
// Mediodía UTC = 07:00 en America/Bogota (UTC-5) del mismo día calendario.
const NOW = new Date("2026-08-16T12:00:00Z");

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: NOW,
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

describe("groupTransactionsByDate", () => {
  it("sin transacciones no genera secciones", () => {
    expect(groupTransactionsByDate([], TZ, NOW)).toEqual([]);
  });

  it("agrupa transacciones del mismo día calendario (zona del espacio) en una sola sección", () => {
    const transactions = [
      makeTransaction({ id: "tx-1", occurredAt: new Date("2026-08-16T23:00:00Z") }), // 18:00 Bogotá
      makeTransaction({ id: "tx-2", occurredAt: new Date("2026-08-16T12:00:00Z") }), // 07:00 Bogotá
    ];
    const sections = groupTransactionsByDate(transactions, TZ, NOW);

    expect(sections).toHaveLength(1);
    expect(sections[0].data.map((t) => t.id)).toEqual(["tx-1", "tx-2"]);
  });

  it("etiqueta el día calendario de `now` como 'Hoy'", () => {
    const sections = groupTransactionsByDate([makeTransaction({ occurredAt: NOW })], TZ, NOW);
    expect(sections[0].label).toBe("Hoy");
  });

  it("etiqueta el día calendario anterior como 'Ayer'", () => {
    const yesterday = new Date(NOW.getTime() - 24 * 60 * 60 * 1000);
    const sections = groupTransactionsByDate([makeTransaction({ occurredAt: yesterday })], TZ, NOW);
    expect(sections[0].label).toBe("Ayer");
  });

  it("una fecha del mismo año usa día y mes sin año", () => {
    const sameYear = new Date("2026-08-01T12:00:00Z");
    const sections = groupTransactionsByDate([makeTransaction({ occurredAt: sameYear })], TZ, NOW);
    expect(sections[0].label).toBe("1 de agosto");
  });

  it("una fecha de otro año incluye el año", () => {
    const otherYear = new Date("2025-08-01T12:00:00Z");
    const sections = groupTransactionsByDate([makeTransaction({ occurredAt: otherYear })], TZ, NOW);
    expect(sections[0].label).toBe("1 de agosto de 2025");
  });

  it("no reagrupa el mismo día si aparece en tramos no consecutivos (input ya viene ordenado)", () => {
    const dayA = new Date("2026-08-16T12:00:00Z");
    const dayB = new Date("2026-08-15T12:00:00Z");
    const transactions = [
      makeTransaction({ id: "tx-1", occurredAt: dayA }),
      makeTransaction({ id: "tx-2", occurredAt: dayB }),
      makeTransaction({ id: "tx-3", occurredAt: dayA }),
    ];
    const sections = groupTransactionsByDate(transactions, TZ, NOW);

    expect(sections).toHaveLength(3);
    expect(sections.map((s) => s.data.map((t) => t.id))).toEqual([["tx-1"], ["tx-2"], ["tx-3"]]);
  });

  it("respeta el orden ascendente cuando la lista de entrada viene en ese orden", () => {
    const older = new Date("2026-08-10T12:00:00Z");
    const newer = new Date("2026-08-16T12:00:00Z");
    const transactions = [
      makeTransaction({ id: "tx-old", occurredAt: older }),
      makeTransaction({ id: "tx-new", occurredAt: newer }),
    ];
    const sections = groupTransactionsByDate(transactions, TZ, NOW);

    expect(sections.map((s) => s.key)).toEqual(["2026-08-10", "2026-08-16"]);
  });
});
