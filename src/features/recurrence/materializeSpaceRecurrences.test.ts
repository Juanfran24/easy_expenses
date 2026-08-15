import { Bill } from "../../models/Bill";
import { RecurringRule } from "../../models/RecurringRule";
import { materializeSpaceRecurrences } from "./materializeSpaceRecurrences";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { listRecurringRules } from "../../data/firebase/repositories/recurringRulesRepository";
import { materializeBillOccurrences } from "./materializeBillOccurrences";
import { materializeRecurringOccurrences } from "./materializeRecurringOccurrences";

jest.mock("../../data/firebase/repositories/billsRepository", () => ({ listBills: jest.fn() }));
jest.mock("../../data/firebase/repositories/recurringRulesRepository", () => ({
  listRecurringRules: jest.fn(),
}));
jest.mock("./materializeBillOccurrences", () => ({ materializeBillOccurrences: jest.fn() }));
jest.mock("./materializeRecurringOccurrences", () => ({
  materializeRecurringOccurrences: jest.fn(),
}));

const mockedListBills = listBills as jest.Mock;
const mockedListRecurringRules = listRecurringRules as jest.Mock;
const mockedMaterializeBillOccurrences = materializeBillOccurrences as jest.Mock;
const mockedMaterializeRecurringOccurrences = materializeRecurringOccurrences as jest.Mock;

const bill = (overrides: Partial<Bill> = {}): Bill =>
  ({
    id: "bill-1",
    active: true,
    recurrence: {
      frequency: "monthly",
      interval: 1,
      dayOfMonth: 1,
      startsAt: new Date(),
      endsAt: null,
      count: null,
    },
    ...overrides,
  } as Bill);

const rule = (overrides: Partial<RecurringRule> = {}): RecurringRule =>
  ({ id: "rule-1", active: true, ...overrides } as RecurringRule);

beforeEach(() => {
  mockedListBills.mockReset();
  mockedListRecurringRules.mockReset();
  mockedMaterializeBillOccurrences.mockReset().mockResolvedValue([]);
  mockedMaterializeRecurringOccurrences.mockReset().mockResolvedValue([]);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("materializeSpaceRecurrences", () => {
  it("materializa solo bills activos con recurrencia y reglas activas", async () => {
    mockedListBills.mockResolvedValue([
      bill({ id: "bill-1" }),
      bill({ id: "bill-2", recurrence: null }), // sin recurrencia: se ignora
      bill({ id: "bill-3", active: false }), // inactivo: se ignora
    ]);
    mockedListRecurringRules.mockResolvedValue([
      rule({ id: "rule-1" }),
      rule({ id: "rule-2", active: false }),
    ]);

    await materializeSpaceRecurrences("space-1");

    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledTimes(1);
    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledWith(
      "space-1",
      expect.objectContaining({ id: "bill-1" })
    );
    expect(mockedMaterializeRecurringOccurrences).toHaveBeenCalledTimes(1);
    expect(mockedMaterializeRecurringOccurrences).toHaveBeenCalledWith(
      "space-1",
      expect.objectContaining({ id: "rule-1" })
    );
  });

  it("no lanza si la lectura de bills/reglas falla (se reporta a consola)", async () => {
    mockedListBills.mockRejectedValue(new Error("network"));
    mockedListRecurringRules.mockResolvedValue([]);

    await expect(materializeSpaceRecurrences("space-1")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("un fallo materializando una regla puntual no impide que las demás se procesen ni lanza", async () => {
    mockedListBills.mockResolvedValue([bill({ id: "bill-1" }), bill({ id: "bill-2" })]);
    mockedListRecurringRules.mockResolvedValue([]);
    mockedMaterializeBillOccurrences
      .mockRejectedValueOnce(new Error("permission-denied"))
      .mockResolvedValueOnce([]);

    await expect(materializeSpaceRecurrences("space-1")).resolves.toBeUndefined();
    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalled();
  });
});
