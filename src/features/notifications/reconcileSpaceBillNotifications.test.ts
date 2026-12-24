import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { listBills } from "../../data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "../../data/firebase/repositories/billOccurrencesRepository";
import { reconcileBillOccurrenceNotifications } from "./billOccurrenceNotifications";
import { setBillReminderOwner } from "./billReminderOwner";
import { reconcileSpaceBillNotifications } from "./reconcileSpaceBillNotifications";

jest.mock("../../data/firebase/repositories/billsRepository", () => ({ listBills: jest.fn() }));
jest.mock("../../data/firebase/repositories/billOccurrencesRepository", () => ({
  listBillOccurrences: jest.fn(),
}));
jest.mock("expo-notifications", () => ({ getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]) }));
jest.mock("./billOccurrenceNotifications", () => ({
  reconcileBillOccurrenceNotifications: jest.fn(),
}));

const mockedListBills = listBills as jest.Mock;
const mockedListOccurrences = listBillOccurrences as jest.Mock;
const mockedReconcile = reconcileBillOccurrenceNotifications as jest.Mock;

const bill = (id: string) => ({ id } as Bill);
const occurrence = (id: string, billId: string) => ({ id, billId } as BillOccurrence);

beforeEach(() => {
  mockedListBills.mockReset();
  mockedListOccurrences.mockReset();
  mockedReconcile.mockReset().mockResolvedValue(undefined);
});

it("reconcilia cada ocurrencia con su propia obligación", async () => {
  const bills = [bill("bill-1"), bill("bill-2")];
  const occurrences = [occurrence("occ-1", "bill-1"), occurrence("occ-2", "bill-2")];
  mockedListBills.mockResolvedValue(bills);
  mockedListOccurrences.mockResolvedValue(occurrences);

  await reconcileSpaceBillNotifications("space-1");

  expect(mockedReconcile).toHaveBeenCalledTimes(2);
  expect(mockedReconcile).toHaveBeenCalledWith("space-1", bills[0], occurrences[0]);
  expect(mockedReconcile).toHaveBeenCalledWith("space-1", bills[1], occurrences[1]);
});

it("si la sesión cambia mientras lee, no programa los pagos de la anterior", async () => {
  await setBillReminderOwner("u1");
  mockedListBills.mockResolvedValue([bill("bill-1")]);
  mockedListOccurrences.mockImplementation(async () => {
    await setBillReminderOwner("u2");
    return [occurrence("occ-1", "bill-1")];
  });

  await reconcileSpaceBillNotifications("space-1");
  expect(mockedReconcile).not.toHaveBeenCalled();
});

it("omite una ocurrencia cuyo billId no se resuelve", async () => {
  mockedListBills.mockResolvedValue([bill("bill-1")]);
  mockedListOccurrences.mockResolvedValue([occurrence("orphan", "missing")]);

  await expect(reconcileSpaceBillNotifications("space-1")).resolves.toBeUndefined();
  expect(mockedReconcile).not.toHaveBeenCalled();
});

it("un rechazo puntual no impide ejecutar las demás reconciliaciones", async () => {
  mockedListBills.mockResolvedValue([bill("bill-1"), bill("bill-2")]);
  mockedListOccurrences.mockResolvedValue([
    occurrence("occ-1", "bill-1"),
    occurrence("occ-2", "bill-2"),
  ]);
  mockedReconcile.mockRejectedValueOnce(new Error("native failure")).mockResolvedValueOnce(undefined);

  await expect(reconcileSpaceBillNotifications("space-1")).resolves.toBeUndefined();
  expect(mockedReconcile).toHaveBeenCalledTimes(2);
  expect(mockedReconcile.mock.calls[1][2]).toEqual(expect.objectContaining({ id: "occ-2" }));
});
