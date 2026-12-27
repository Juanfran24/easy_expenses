import { goalContributionFromFirestore } from "./goalContribution";

const snapshot = (overrides: Record<string, unknown> = {}) => ({
  id: "c-1",
  data: () => ({ goalId: "goal-1", amountMinor: 100, currency: "COP", source: "manual",
    occurredAt: new Date("2026-01-01"), createdBy: "u1", createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"), schemaVersion: 2, ...overrides }),
}) as never;

describe("goalContributionFromFirestore", () => {
  it("mapea una contribución manual", () => expect(goalContributionFromFirestore(snapshot())).toMatchObject({ id: "c-1", source: "manual" }));
  it("acepta ambos vínculos para transferencias", () => expect(goalContributionFromFirestore(snapshot({ source: "transfer", transactionId: "tx-1", sourceAccountId: "acc-1" }))).toMatchObject({ transactionId: "tx-1", sourceAccountId: "acc-1" }));
  it("rechaza transferencias sin vínculos", () => expect(() => goalContributionFromFirestore(snapshot({ source: "transfer" }))).toThrow());
});
