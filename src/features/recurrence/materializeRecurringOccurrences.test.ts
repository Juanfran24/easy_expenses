import { RecurringRule } from "../../models/RecurringRule";
import {
  materializeRecurringOccurrences,
  planRecurringOccurrenceMaterialization,
} from "./materializeRecurringOccurrences";
import {
  createRecurringOccurrenceWithId,
  listRecurringOccurrences,
} from "../../data/firebase/repositories/recurringOccurrencesRepository";

jest.mock("../../data/firebase/repositories/recurringOccurrencesRepository", () => ({
  createRecurringOccurrenceWithId: jest.fn(),
  listRecurringOccurrences: jest.fn(),
}));

const mockedListRecurringOccurrences = listRecurringOccurrences as jest.Mock;
const mockedCreateRecurringOccurrenceWithId = createRecurringOccurrenceWithId as jest.Mock;

beforeEach(() => {
  mockedListRecurringOccurrences.mockReset();
  mockedCreateRecurringOccurrenceWithId.mockReset();
});

const ruleBase = {
  id: "rule-1",
  timezone: "America/Bogota",
  amountMinor: 2_000_000,
};

describe("planRecurringOccurrenceMaterialization", () => {
  it("genera candidatos con id determinista para fechas sin ocurrencia existente", () => {
    const rule = {
      ...ruleBase,
      recurrence: {
        frequency: "monthly" as const,
        interval: 1,
        dayOfMonth: 30,
        startsAt: new Date("2026-01-30T15:00:00.000Z"),
        endsAt: null,
        count: null,
      },
    };

    const plan = planRecurringOccurrenceMaterialization(rule, [], {
      horizonEnd: new Date("2026-04-01T00:00:00Z"),
    });

    expect(plan).toHaveLength(3); // ene, feb (recortado a 28), mar
    expect(plan[0].id).toBe("rule-1_2026-01-30");
    expect(plan.every((c) => c.ruleId === "rule-1")).toBe(true);
    expect(plan.every((c) => c.amountMinor === 2_000_000)).toBe(true);
  });

  it("no duplica una fecha ya materializada", () => {
    const startsAt = new Date("2026-01-30T15:00:00.000Z");
    const rule = {
      ...ruleBase,
      recurrence: {
        frequency: "monthly" as const,
        interval: 1,
        dayOfMonth: 30,
        startsAt,
        endsAt: null,
        count: null,
      },
    };

    const plan = planRecurringOccurrenceMaterialization(rule, [{ occurredAt: startsAt }], {
      horizonEnd: new Date("2026-04-01T00:00:00Z"),
    });

    expect(plan).toHaveLength(2);
    expect(plan.every((c) => c.occurredAt > startsAt)).toBe(true);
  });
});

describe("materializeRecurringOccurrences", () => {
  const recurringRule: RecurringRule = {
    id: "rule-1",
    type: "income",
    amountMinor: 2_000_000,
    currency: "COP",
    categoryId: "cat-income",
    accountId: "acc-1",
    recurrence: {
      frequency: "monthly",
      interval: 1,
      dayOfMonth: 30,
      startsAt: new Date("2026-01-30T15:00:00.000Z"),
      endsAt: null,
      count: null,
    },
    timezone: "America/Bogota",
    active: true,
    createdBy: "u1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    schemaVersion: 2,
  };

  it("no genera ocurrencias para una regla inactiva", async () => {
    const rule: RecurringRule = { ...recurringRule, active: false };
    const result = await materializeRecurringOccurrences("space-1", rule);

    expect(result).toEqual([]);
    expect(mockedListRecurringOccurrences).not.toHaveBeenCalled();
  });

  it("crea con createRecurringOccurrenceWithId solo las ocurrencias faltantes dentro del horizonte", async () => {
    mockedListRecurringOccurrences.mockResolvedValue([]);
    mockedCreateRecurringOccurrenceWithId.mockImplementation((_spaceId, id) =>
      Promise.resolve({ id, ruleId: "rule-1", status: "pending" })
    );

    const result = await materializeRecurringOccurrences("space-1", recurringRule, 60);

    expect(mockedListRecurringOccurrences).toHaveBeenCalledWith("space-1", "rule-1");
    expect(result.length).toBe(mockedCreateRecurringOccurrenceWithId.mock.calls.length);
    expect(result.length).toBeGreaterThan(0);
  });

  it("ejecutar la materialización dos veces no duplica", async () => {
    mockedListRecurringOccurrences.mockResolvedValueOnce([]);
    mockedCreateRecurringOccurrenceWithId.mockImplementation((_spaceId, id, input) =>
      Promise.resolve({ id, ruleId: input.ruleId, occurredAt: input.occurredAt, status: "pending" })
    );
    const firstRun = await materializeRecurringOccurrences("space-1", recurringRule, 60);
    expect(firstRun.length).toBeGreaterThan(0);

    mockedListRecurringOccurrences.mockResolvedValueOnce(
      firstRun.map((occurrence) => ({ occurredAt: occurrence.occurredAt }))
    );
    mockedCreateRecurringOccurrenceWithId.mockClear();
    const secondRun = await materializeRecurringOccurrences("space-1", recurringRule, 60);

    expect(secondRun).toEqual([]);
    expect(mockedCreateRecurringOccurrenceWithId).not.toHaveBeenCalled();
  });
});
