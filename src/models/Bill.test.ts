// S-06.4: Bill gana funciones de serialización (antes solo era una interfaz
// plana, S-06.1) — necesarias para pasar una obligación por parámetros de
// navegación al editarla, mismo patrón que
// models/FinanceTransaction.ts#serializeFinanceTransaction (S-05.7).
import { Bill, deserializeBill, serializeBill } from "./Bill";

const baseBill: Bill = {
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-1",
  defaultAccountId: "acc-1",
  recurrence: null,
  reminderOffsetsDays: [3, 7],
  timezone: "America/Bogota",
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  schemaVersion: 2,
};

describe("serializeBill / deserializeBill", () => {
  it("convierte createdAt/updatedAt a ISO y de vuelta a Date", () => {
    const serialized = serializeBill(baseBill);
    expect(serialized.createdAt).toBe(baseBill.createdAt.toISOString());
    expect(serialized.updatedAt).toBe(baseBill.updatedAt.toISOString());

    const roundTripped = deserializeBill(serialized);
    expect(roundTripped.createdAt).toEqual(baseBill.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseBill.updatedAt);
  });

  it("recurrence null se mantiene null en ambas direcciones", () => {
    const serialized = serializeBill(baseBill);
    expect(serialized.recurrence).toBeNull();
    expect(deserializeBill(serialized).recurrence).toBeNull();
  });

  it("serializa/deserializa las fechas anidadas de recurrence, incluida endsAt ausente", () => {
    const withRecurrence: Bill = {
      ...baseBill,
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 5,
        startsAt: new Date("2026-08-05T00:00:00.000Z"),
        endsAt: null,
        count: null,
      },
    };

    const serialized = serializeBill(withRecurrence);
    expect(serialized.recurrence?.startsAt).toBe("2026-08-05T00:00:00.000Z");
    expect(serialized.recurrence?.endsAt).toBeNull();

    const roundTripped = deserializeBill(serialized);
    expect(roundTripped.recurrence?.startsAt).toEqual(withRecurrence.recurrence?.startsAt);
    expect(roundTripped.recurrence?.endsAt).toBeNull();
  });

  it("serializa/deserializa endsAt cuando sí existe", () => {
    const withRecurrence: Bill = {
      ...baseBill,
      recurrence: {
        frequency: "weekly",
        interval: 2,
        weekday: 1,
        startsAt: new Date("2026-08-05T00:00:00.000Z"),
        endsAt: new Date("2027-08-05T00:00:00.000Z"),
        count: null,
      },
    };

    const roundTripped = deserializeBill(serializeBill(withRecurrence));
    expect(roundTripped.recurrence?.endsAt).toEqual(withRecurrence.recurrence?.endsAt);
  });

  it("migratedAt ausente se mantiene undefined", () => {
    expect(serializeBill(baseBill).migratedAt).toBeUndefined();
  });

  it("migratedAt presente hace round-trip exacto", () => {
    const migrated: Bill = { ...baseBill, migratedAt: new Date("2026-08-10T00:00:00.000Z") };
    const roundTripped = deserializeBill(serializeBill(migrated));
    expect(roundTripped.migratedAt).toEqual(migrated.migratedAt);
  });
});
