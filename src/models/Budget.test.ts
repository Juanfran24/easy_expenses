import { Budget, deserializeBudget, serializeBudget } from "./Budget";

const baseBudget: Budget = {
  id: "2026-08__category__cat-food",
  periodKey: "2026-08",
  scope: "category",
  categoryId: "cat-food",
  limitMinor: 500_000,
  currency: "COP",
  repeatsMonthly: true,
  createdBy: "u1",
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  updatedAt: new Date("2026-08-02T13:30:00.000Z"),
  schemaVersion: 2,
};

describe("serializeBudget / deserializeBudget", () => {
  it("convierte createdAt/updatedAt a ISO y de vuelta a Date", () => {
    const serialized = serializeBudget(baseBudget);
    expect(serialized.createdAt).toBe(baseBudget.createdAt.toISOString());
    expect(serialized.updatedAt).toBe(baseBudget.updatedAt.toISOString());

    const roundTripped = deserializeBudget(serialized);
    expect(roundTripped.createdAt).toEqual(baseBudget.createdAt);
    expect(roundTripped.updatedAt).toEqual(baseBudget.updatedAt);
  });

  it("conserva el resto de los campos sin transformar", () => {
    const roundTripped = deserializeBudget(serializeBudget(baseBudget));
    expect(roundTripped).toMatchObject({
      id: baseBudget.id,
      periodKey: baseBudget.periodKey,
      scope: baseBudget.scope,
      categoryId: baseBudget.categoryId,
      limitMinor: baseBudget.limitMinor,
      currency: baseBudget.currency,
      repeatsMonthly: baseBudget.repeatsMonthly,
      createdBy: baseBudget.createdBy,
      schemaVersion: baseBudget.schemaVersion,
    });
  });
});
