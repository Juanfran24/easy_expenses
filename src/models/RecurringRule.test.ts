// Mismo patrón que models/Bill.test.ts (S-06.4): serialización necesaria
// para pasar la plantilla por parámetros de navegación serializables.
import { RecurringRule, deserializeRecurringRule, serializeRecurringRule } from "./RecurringRule";

const baseRule: RecurringRule = {
  id: "rule-1",
  type: "expense",
  amountMinor: 50_000,
  currency: "COP",
  categoryId: "cat-1",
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
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  schemaVersion: 2,
};

describe("serializeRecurringRule / deserializeRecurringRule", () => {
  it("convierte createdAt/updatedAt a ISO y de vuelta a Date", () => {
    const serialized = serializeRecurringRule(baseRule);
    expect(serialized.createdAt).toBe(baseRule.createdAt.toISOString());
    expect(serialized.updatedAt).toBe(baseRule.updatedAt.toISOString());

    const roundTripped = deserializeRecurringRule(serialized);
    expect(roundTripped.createdAt).toEqual(baseRule.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseRule.updatedAt);
  });

  it("serializa/deserializa las fechas anidadas de recurrence, incluida endsAt ausente", () => {
    const serialized = serializeRecurringRule(baseRule);
    expect(serialized.recurrence.startsAt).toBe("2026-08-05T00:00:00.000Z");
    expect(serialized.recurrence.endsAt).toBeNull();

    const roundTripped = deserializeRecurringRule(serialized);
    expect(roundTripped.recurrence.startsAt).toEqual(baseRule.recurrence.startsAt);
    expect(roundTripped.recurrence.endsAt).toBeNull();
  });

  it("serializa/deserializa endsAt cuando sí existe", () => {
    const withEndsAt: RecurringRule = {
      ...baseRule,
      recurrence: { ...baseRule.recurrence, endsAt: new Date("2027-08-05T00:00:00.000Z") },
    };

    const roundTripped = deserializeRecurringRule(serializeRecurringRule(withEndsAt));
    expect(roundTripped.recurrence.endsAt).toEqual(withEndsAt.recurrence.endsAt);
  });

  it("conserva los campos no anidados sin transformar", () => {
    const roundTripped = deserializeRecurringRule(serializeRecurringRule(baseRule));
    expect(roundTripped).toMatchObject({
      id: baseRule.id,
      type: baseRule.type,
      amountMinor: baseRule.amountMinor,
      currency: baseRule.currency,
      categoryId: baseRule.categoryId,
      accountId: baseRule.accountId,
      active: baseRule.active,
    });
  });
});
