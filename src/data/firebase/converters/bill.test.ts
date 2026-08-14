import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { billFromFirestore } from "./bill";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("billFromFirestore", () => {
  it("mapea un documento válido sin recurrencia, convirtiendo Timestamp a Date", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-08-13T00:00:00.000Z"));
    const snapshot = fakeSnapshot("bill-1", {
      name: "Arriendo",
      defaultAmountMinor: 1_500_000,
      currency: "COP",
      categoryId: "cat-expense",
      defaultAccountId: null,
      recurrence: null,
      reminderOffsetsDays: [7, 3, 1],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const bill = billFromFirestore(snapshot);

    expect(bill).toEqual({
      id: "bill-1",
      name: "Arriendo",
      defaultAmountMinor: 1_500_000,
      currency: "COP",
      categoryId: "cat-expense",
      defaultAccountId: null,
      recurrence: null,
      reminderOffsetsDays: [7, 3, 1],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: new Date("2026-08-13T00:00:00.000Z"),
      updatedAt: new Date("2026-08-13T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("acepta un documento sin note ni defaultAccountId (opcionales)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("bill-2", {
      name: "Internet",
      defaultAmountMinor: 120_000,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const bill = billFromFirestore(snapshot);

    expect(bill.note).toBeUndefined();
    expect(bill.defaultAccountId).toBeNull();
  });

  it("convierte la recurrencia embebida, incluyendo sus fechas Timestamp→Date", () => {
    const now = new Date();
    const startsAt = Timestamp.fromDate(new Date("2026-08-01T00:00:00.000Z"));
    const snapshot = fakeSnapshot("bill-3", {
      name: "Suscripción",
      defaultAmountMinor: 50_000,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 1,
        startsAt,
        endsAt: null,
        count: null,
      },
      reminderOffsetsDays: [3],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const bill = billFromFirestore(snapshot);

    expect(bill.recurrence).toEqual({
      frequency: "monthly",
      interval: 1,
      dayOfMonth: 1,
      startsAt: new Date("2026-08-01T00:00:00.000Z"),
      endsAt: null,
      count: null,
    });
  });

  it("rechaza un defaultAmountMinor no positivo (invariante de monto, ADR-0003)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("bill-bad", {
      name: "Rota",
      defaultAmountMinor: 0,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => billFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un documento sin createdAt/updatedAt (obligatorios en Bill)", () => {
    const snapshot = fakeSnapshot("bill-bad-2", {
      name: "Sin fechas",
      defaultAmountMinor: 10_000,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      schemaVersion: 2,
    });

    expect(() => billFromFirestore(snapshot)).toThrow();
  });

  it("mapea legacyId/migratedAt cuando el documento viene de la migración de Payments (S-06.2)", () => {
    const now = new Date();
    const migratedAt = Timestamp.fromDate(new Date("2026-08-14T00:00:00.000Z"));
    const snapshot = fakeSnapshot("bill-migrated", {
      name: "Netflix",
      defaultAmountMinor: 32900,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [3],
      timezone: "America/Bogota",
      active: true,
      legacyId: "pay-1",
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      migratedAt,
      schemaVersion: 2,
    });

    const bill = billFromFirestore(snapshot);

    expect(bill.legacyId).toBe("pay-1");
    expect(bill.migratedAt).toEqual(new Date("2026-08-14T00:00:00.000Z"));
  });

  it("acepta un documento sin legacyId/migratedAt (obligación creada directamente en v2)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("bill-native", {
      name: "Arriendo",
      defaultAmountMinor: 1_500_000,
      currency: "COP",
      categoryId: "cat-expense",
      recurrence: null,
      reminderOffsetsDays: [],
      timezone: "America/Bogota",
      active: true,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const bill = billFromFirestore(snapshot);

    expect(bill.legacyId).toBeUndefined();
    expect(bill.migratedAt).toBeUndefined();
  });
});
