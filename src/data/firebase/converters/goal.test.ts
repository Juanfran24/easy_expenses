import { Timestamp } from "firebase/firestore";
import { goalFromFirestore } from "./goal";

const snapshot = (overrides: Record<string, unknown> = {}) => ({
  id: "goal-1",
  data: () => ({
    name: "Viaje", targetAmountMinor: 100, currency: "COP", targetDate: null,
    linkedAccountId: null, icon: "flight", color: "#37CAA0", status: "active",
    createdBy: "u1", createdAt: Timestamp.fromDate(new Date("2026-01-01")),
    updatedAt: Timestamp.fromDate(new Date("2026-01-02")), schemaVersion: 2, ...overrides,
  }),
}) as never;

describe("goalFromFirestore", () => {
  it("convierte timestamps y conserva campos nullable", () => {
    const result = goalFromFirestore(snapshot());
    expect(result).toMatchObject({ id: "goal-1", targetDate: null, linkedAccountId: null });
    expect(result.createdAt).toEqual(new Date("2026-01-01"));
  });
  it("convierte targetDate cuando existe", () => {
    const date = new Date("2027-01-01");
    expect(goalFromFirestore(snapshot({ targetDate: Timestamp.fromDate(date) })).targetDate).toEqual(date);
  });
});
