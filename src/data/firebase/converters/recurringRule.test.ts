import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { recurringRuleFromFirestore } from "./recurringRule";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("recurringRuleFromFirestore", () => {
  it("mapea un documento válido, convirtiendo Timestamp a Date incluida la recurrencia anidada", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-08-13T00:00:00.000Z"));
    const startsAt = Timestamp.fromDate(new Date("2026-08-05T00:00:00.000Z"));
    const snapshot = fakeSnapshot("rule-1", {
      type: "expense",
      amountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-expense",
      accountId: "acc-1",
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 5,
        startsAt,
        endsAt: null,
        count: null,
      },
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const rule = recurringRuleFromFirestore(snapshot);

    expect(rule).toEqual({
      id: "rule-1",
      type: "expense",
      amountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-expense",
      accountId: "acc-1",
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 5,
        startsAt: new Date("2026-08-05T00:00:00.000Z"),
        endsAt: null,
        count: null,
      },
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: new Date("2026-08-13T00:00:00.000Z"),
      updatedAt: new Date("2026-08-13T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("acepta un documento sin payee ni note (opcionales)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("rule-2", {
      type: "income",
      amountMinor: 2_000_000,
      currency: "COP",
      categoryId: "cat-income",
      accountId: "acc-1",
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 30,
        startsAt: now,
        endsAt: null,
        count: null,
      },
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const rule = recurringRuleFromFirestore(snapshot);

    expect(rule.payee).toBeUndefined();
    expect(rule.note).toBeUndefined();
  });

  it("rechaza un type distinto de income/expense (v1 no admite transferencia recurrente)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("rule-bad", {
      type: "transfer",
      amountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-1",
      accountId: "acc-1",
      recurrence: {
        frequency: "weekly",
        interval: 1,
        weekday: 1,
        startsAt: now,
        endsAt: null,
        count: null,
      },
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => recurringRuleFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un amountMinor no positivo", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("rule-bad-2", {
      type: "expense",
      amountMinor: 0,
      currency: "COP",
      categoryId: "cat-1",
      accountId: "acc-1",
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 1,
        startsAt: now,
        endsAt: null,
        count: null,
      },
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => recurringRuleFromFirestore(snapshot)).toThrow();
  });

  it("rechaza recurrence ausente (RecurringRule la exige, a diferencia de Bill.recurrence)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("rule-bad-3", {
      type: "expense",
      amountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-1",
      accountId: "acc-1",
      recurrence: null,
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => recurringRuleFromFirestore(snapshot)).toThrow();
  });
});
