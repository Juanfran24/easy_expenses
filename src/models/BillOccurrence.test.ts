// S-06.4: BillOccurrence gana funciones de serialización (antes solo era
// una interfaz plana, S-06.1) — mismo motivo y patrón que Bill.test.ts.
import { BillOccurrence, deserializeBillOccurrence, serializeBillOccurrence } from "./BillOccurrence";

const baseOccurrence: BillOccurrence = {
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 1_500_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  schemaVersion: 2,
};

describe("serializeBillOccurrence / deserializeBillOccurrence", () => {
  it("convierte dueAt/createdAt/updatedAt a ISO y de vuelta a Date", () => {
    const serialized = serializeBillOccurrence(baseOccurrence);
    expect(serialized.dueAt).toBe(baseOccurrence.dueAt.toISOString());

    const roundTripped = deserializeBillOccurrence(serialized);
    expect(roundTripped.dueAt).toEqual(baseOccurrence.dueAt);
    expect(roundTripped.createdAt).toEqual(baseOccurrence.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseOccurrence.updatedAt);
  });

  it("paidAt ausente se mantiene undefined", () => {
    expect(serializeBillOccurrence(baseOccurrence).paidAt).toBeUndefined();
  });

  it("paidAt presente hace round-trip exacto", () => {
    const paid: BillOccurrence = {
      ...baseOccurrence,
      status: "paid",
      paidAt: new Date("2026-08-15T13:00:00.000Z"),
    };
    const roundTripped = deserializeBillOccurrence(serializeBillOccurrence(paid));
    expect(roundTripped.paidAt).toEqual(paid.paidAt);
  });

  it("migratedAt presente hace round-trip exacto", () => {
    const migrated: BillOccurrence = {
      ...baseOccurrence,
      migratedAt: new Date("2026-08-10T00:00:00.000Z"),
    };
    const roundTripped = deserializeBillOccurrence(serializeBillOccurrence(migrated));
    expect(roundTripped.migratedAt).toEqual(migrated.migratedAt);
  });
});
