import { Bill } from "../../models/Bill";
import { materializeSpaceRecurrences } from "./materializeSpaceRecurrences";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { materializeBillOccurrences } from "./materializeBillOccurrences";

jest.mock("../../data/firebase/repositories/billsRepository", () => ({ listBills: jest.fn() }));
jest.mock("./materializeBillOccurrences", () => ({ materializeBillOccurrences: jest.fn() }));

const mockedListBills = listBills as jest.Mock;
const mockedMaterializeBillOccurrences = materializeBillOccurrences as jest.Mock;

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

beforeEach(() => {
  mockedListBills.mockReset();
  mockedMaterializeBillOccurrences.mockReset().mockResolvedValue([]);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("materializeSpaceRecurrences", () => {
  it("materializa solo bills activos con recurrencia", async () => {
    mockedListBills.mockResolvedValue([
      bill({ id: "bill-1" }),
      bill({ id: "bill-2", recurrence: null }), // sin recurrencia: se ignora
      bill({ id: "bill-3", active: false }), // inactivo: se ignora
    ]);

    await materializeSpaceRecurrences("space-1");

    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledTimes(1);
    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledWith(
      "space-1",
      expect.objectContaining({ id: "bill-1" })
    );
  });

  it("no lanza si la lectura de bills/reglas falla (se reporta a consola)", async () => {
    mockedListBills.mockRejectedValue(new Error("network"));

    await expect(materializeSpaceRecurrences("space-1")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("un fallo materializando una regla puntual no impide que las demás se procesen ni lanza", async () => {
    mockedListBills.mockResolvedValue([bill({ id: "bill-1" }), bill({ id: "bill-2" })]);
    mockedMaterializeBillOccurrences
      .mockRejectedValueOnce(new Error("permission-denied"))
      .mockResolvedValueOnce([]);

    await expect(materializeSpaceRecurrences("space-1")).resolves.toBeUndefined();
    expect(mockedMaterializeBillOccurrences).toHaveBeenCalledTimes(2);
    expect(console.error).toHaveBeenCalled();
  });
});
