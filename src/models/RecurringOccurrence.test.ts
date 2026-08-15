// Mismo patrón que models/BillOccurrence.test.ts (S-06.4).
import {
  RecurringOccurrence,
  deserializeRecurringOccurrence,
  serializeRecurringOccurrence,
} from "./RecurringOccurrence";

const baseOccurrence: RecurringOccurrence = {
  id: "occ-1",
  ruleId: "rule-1",
  occurredAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 50_000,
  status: "pending",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  schemaVersion: 2,
};

describe("serializeRecurringOccurrence / deserializeRecurringOccurrence", () => {
  it("convierte occurredAt/createdAt/updatedAt a ISO y de vuelta a Date", () => {
    const serialized = serializeRecurringOccurrence(baseOccurrence);
    expect(serialized.occurredAt).toBe(baseOccurrence.occurredAt.toISOString());

    const roundTripped = deserializeRecurringOccurrence(serialized);
    expect(roundTripped.occurredAt).toEqual(baseOccurrence.occurredAt);
    expect(roundTripped.createdAt).toEqual(baseOccurrence.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseOccurrence.updatedAt);
  });

  it("confirmedAt ausente se mantiene undefined", () => {
    expect(serializeRecurringOccurrence(baseOccurrence).confirmedAt).toBeUndefined();
  });

  it("confirmedAt presente hace round-trip exacto", () => {
    const confirmed: RecurringOccurrence = {
      ...baseOccurrence,
      status: "confirmed",
      confirmedAt: new Date("2026-08-15T13:00:00.000Z"),
    };
    const roundTripped = deserializeRecurringOccurrence(serializeRecurringOccurrence(confirmed));
    expect(roundTripped.confirmedAt).toEqual(confirmed.confirmedAt);
  });
});
