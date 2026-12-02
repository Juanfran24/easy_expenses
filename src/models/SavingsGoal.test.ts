import { SavingsGoal, deserializeSavingsGoal, serializeSavingsGoal } from "./SavingsGoal";

const baseGoal: SavingsGoal = {
  id: "goal-1",
  name: "Viaje",
  targetAmountMinor: 5_000_000,
  currency: "COP",
  targetDate: new Date("2027-01-15T00:00:00.000Z"),
  linkedAccountId: "acc-1",
  icon: "flight",
  color: "#37CAA0",
  status: "active",
  createdBy: "u1",
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  updatedAt: new Date("2026-08-02T13:30:00.000Z"),
  schemaVersion: 2,
};

describe("serializeSavingsGoal / deserializeSavingsGoal", () => {
  it("convierte todas las fechas a ISO y de vuelta a Date", () => {
    const serialized = serializeSavingsGoal(baseGoal);
    expect(serialized.targetDate).toBe(baseGoal.targetDate?.toISOString());
    expect(serialized.createdAt).toBe(baseGoal.createdAt.toISOString());
    expect(serialized.updatedAt).toBe(baseGoal.updatedAt.toISOString());

    const roundTripped = deserializeSavingsGoal(serialized);
    expect(roundTripped.targetDate).toEqual(baseGoal.targetDate);
    expect(roundTripped.createdAt).toEqual(baseGoal.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseGoal.updatedAt);
  });

  it.each([null, undefined] as const)("conserva targetDate %s", (targetDate) => {
    expect(deserializeSavingsGoal(serializeSavingsGoal({ ...baseGoal, targetDate })).targetDate)
      .toBe(targetDate);
  });

  it("conserva el resto de los campos sin transformar", () => {
    expect(deserializeSavingsGoal(serializeSavingsGoal(baseGoal))).toMatchObject({
      id: baseGoal.id,
      name: baseGoal.name,
      targetAmountMinor: baseGoal.targetAmountMinor,
      currency: baseGoal.currency,
      linkedAccountId: baseGoal.linkedAccountId,
      icon: baseGoal.icon,
      color: baseGoal.color,
      status: baseGoal.status,
      createdBy: baseGoal.createdBy,
      schemaVersion: 2,
    });
  });
});
