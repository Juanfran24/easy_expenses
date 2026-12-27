import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { billOccurrenceFromFirestore } from "./billOccurrence";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("billOccurrenceFromFirestore", () => {
  it("mapea una ocurrencia programada, convirtiendo Timestamp a Date", () => {
    const dueAt = Timestamp.fromDate(new Date("2026-09-01T00:00:00.000Z"));
    const createdAt = Timestamp.fromDate(new Date("2026-08-13T00:00:00.000Z"));
    const snapshot = fakeSnapshot("occ-1", {
      billId: "bill-1",
      dueAt,
      amountMinor: 1_500_000,
      status: "scheduled",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const occurrence = billOccurrenceFromFirestore(snapshot);

    expect(occurrence).toEqual({
      id: "occ-1",
      billId: "bill-1",
      dueAt: new Date("2026-09-01T00:00:00.000Z"),
      amountMinor: 1_500_000,
      status: "scheduled",
      paidAt: null,
      paidFromAccountId: null,
      linkedTransactionId: null,
      createdAt: new Date("2026-08-13T00:00:00.000Z"),
      updatedAt: new Date("2026-08-13T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("conserva la fecha de la serie de una cuota movida", () => {
    const now = new Date();
    const cycleDueAt = new Date("2026-09-01T00:00:00.000Z");
    const occurrence = billOccurrenceFromFirestore(fakeSnapshot("occ-1", {
      billId: "bill-1", dueAt: now, cycleDueAt: Timestamp.fromDate(cycleDueAt), amountMinor: 1, status: "scheduled",
      createdAt: now, updatedAt: now, schemaVersion: 2,
    }));

    expect(occurrence.cycleDueAt).toEqual(cycleDueAt);
  });

  it("mapea una ocurrencia pagada con transacción vinculada y paidAt", () => {
    const now = new Date();
    const paidAt = Timestamp.fromDate(new Date("2026-08-20T12:00:00.000Z"));
    const snapshot = fakeSnapshot("occ-2", {
      billId: "bill-1",
      dueAt: now,
      amountMinor: 50_000,
      status: "paid",
      paidAt,
      paidFromAccountId: "acc-1",
      linkedTransactionId: "tx-1",
      notificationIds: ["notif-1"],
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const occurrence = billOccurrenceFromFirestore(snapshot);

    expect(occurrence.status).toBe("paid");
    expect(occurrence.paidAt).toEqual(new Date("2026-08-20T12:00:00.000Z"));
    expect(occurrence.paidFromAccountId).toBe("acc-1");
    expect(occurrence.linkedTransactionId).toBe("tx-1");
    expect(occurrence.notificationIds).toEqual(["notif-1"]);
  });

  it("rechaza un status fuera de scheduled/paid/skipped (due/overdue son derivados, nunca persistidos)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("occ-bad", {
      billId: "bill-1",
      dueAt: now,
      amountMinor: 50_000,
      status: "overdue",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => billOccurrenceFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un amountMinor no positivo", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("occ-bad-2", {
      billId: "bill-1",
      dueAt: now,
      amountMinor: -1,
      status: "scheduled",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => billOccurrenceFromFirestore(snapshot)).toThrow();
  });

  it("mapea legacyId/migratedAt cuando la ocurrencia viene de la migración de Payments (S-06.2)", () => {
    const now = new Date();
    const migratedAt = Timestamp.fromDate(new Date("2026-08-14T00:00:00.000Z"));
    const snapshot = fakeSnapshot("occ-migrated", {
      billId: "bill-1",
      dueAt: now,
      amountMinor: 32900,
      status: "paid",
      legacyId: "pay-1",
      createdAt: now,
      updatedAt: now,
      migratedAt,
      schemaVersion: 2,
    });

    const occurrence = billOccurrenceFromFirestore(snapshot);

    expect(occurrence.legacyId).toBe("pay-1");
    expect(occurrence.migratedAt).toEqual(new Date("2026-08-14T00:00:00.000Z"));
  });
});
