import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { recurringOccurrenceFromFirestore } from "./recurringOccurrence";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("recurringOccurrenceFromFirestore", () => {
  it("mapea una ocurrencia pendiente, convirtiendo Timestamp a Date", () => {
    const occurredAt = Timestamp.fromDate(new Date("2026-09-01T00:00:00.000Z"));
    const createdAt = Timestamp.fromDate(new Date("2026-08-13T00:00:00.000Z"));
    const snapshot = fakeSnapshot("occ-1", {
      ruleId: "rule-1",
      occurredAt,
      amountMinor: 50_000,
      status: "pending",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const occurrence = recurringOccurrenceFromFirestore(snapshot);

    expect(occurrence).toEqual({
      id: "occ-1",
      ruleId: "rule-1",
      occurredAt: new Date("2026-09-01T00:00:00.000Z"),
      amountMinor: 50_000,
      status: "pending",
      confirmedAt: null,
      linkedTransactionId: null,
      createdAt: new Date("2026-08-13T00:00:00.000Z"),
      updatedAt: new Date("2026-08-13T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("mapea una ocurrencia confirmada con transacción vinculada", () => {
    const now = new Date();
    const confirmedAt = Timestamp.fromDate(new Date("2026-08-20T12:00:00.000Z"));
    const snapshot = fakeSnapshot("occ-2", {
      ruleId: "rule-1",
      occurredAt: now,
      amountMinor: 50_000,
      status: "confirmed",
      confirmedAt,
      linkedTransactionId: "tx-1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const occurrence = recurringOccurrenceFromFirestore(snapshot);

    expect(occurrence.status).toBe("confirmed");
    expect(occurrence.confirmedAt).toEqual(new Date("2026-08-20T12:00:00.000Z"));
    expect(occurrence.linkedTransactionId).toBe("tx-1");
  });

  it("rechaza un status fuera de pending/confirmed/skipped", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("occ-bad", {
      ruleId: "rule-1",
      occurredAt: now,
      amountMinor: 50_000,
      status: "paid",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => recurringOccurrenceFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un amountMinor no positivo", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("occ-bad-2", {
      ruleId: "rule-1",
      occurredAt: now,
      amountMinor: -1,
      status: "pending",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => recurringOccurrenceFromFirestore(snapshot)).toThrow();
  });
});
