import * as Notifications from "expo-notifications";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { updateBillOccurrence } from "../../data/firebase/repositories/billOccurrencesRepository";
import { getNotificationPermissionState } from "./notificationPermissions";
import { setBillReminderOwner } from "./billReminderOwner";
import {
  planBillOccurrenceReminders,
  reconcileBillOccurrenceNotifications,
} from "./billOccurrenceNotifications";

jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));
jest.mock("../../data/firebase/repositories/billOccurrencesRepository", () => ({
  updateBillOccurrence: jest.fn(),
}));
jest.mock("./notificationPermissions", () => ({
  getNotificationPermissionState: jest.fn(),
}));

const mockedCancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const mockedSchedule = Notifications.scheduleNotificationAsync as jest.Mock;
const mockedUpdateOccurrence = updateBillOccurrence as jest.Mock;
const mockedGetPermission = getNotificationPermissionState as jest.Mock;

const bill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 800_000,
  currency: "COP",
  categoryId: "cat-1",
  recurrence: null,
  reminderOffsetsDays: [1, 3],
  timezone: "America/Bogota",
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

const occurrence = (overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 800_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  schemaVersion: 2,
  ...overrides,
});

beforeEach(async () => {
  await setBillReminderOwner("u1");
  mockedCancel.mockReset().mockResolvedValue(undefined);
  mockedSchedule.mockReset();
  mockedUpdateOccurrence.mockReset().mockResolvedValue({ id: "occ-1" });
  mockedGetPermission.mockReset().mockResolvedValue({ status: "granted", canAskAgain: false });
});

describe("planBillOccurrenceReminders", () => {
  it("filtra offsets pasados y conserva los que disparan en el futuro", () => {
    const reminders = planBillOccurrenceReminders(
      bill({ reminderOffsetsDays: [0, 1, 3] }),
      occurrence(),
      new Date("2026-08-18T17:00:00.000Z")
    );

    expect(reminders).toEqual([
      { offsetDays: 0, triggerAt: new Date("2026-08-20T17:00:00.000Z") },
      { offsetDays: 1, triggerAt: new Date("2026-08-19T17:00:00.000Z") },
    ]);
  });

  it("devuelve vacío cuando reminderOffsetsDays está vacío", () => {
    expect(
      planBillOccurrenceReminders(
        bill({ reminderOffsetsDays: [] }),
        occurrence(),
        new Date("2026-08-18T17:00:00.000Z")
      )
    ).toEqual([]);
  });
});

describe("reconcileBillOccurrenceNotifications", () => {
  it("cancela siempre todos los ids existentes", async () => {
    await reconcileBillOccurrenceNotifications(
      "space-1",
      bill({ reminderOffsetsDays: [] }),
      occurrence({ notificationIds: ["old-1", "old-2"] })
    );

    expect(mockedCancel).toHaveBeenCalledTimes(2);
    expect(mockedCancel).toHaveBeenCalledWith("old-1");
    expect(mockedCancel).toHaveBeenCalledWith("old-2");
  });

  it("no programa y limpia notificationIds cuando la ocurrencia no está scheduled", async () => {
    await reconcileBillOccurrenceNotifications(
      "space-1",
      bill(),
      occurrence({ status: "paid", notificationIds: ["old-1"] })
    );

    expect(mockedCancel).toHaveBeenCalledWith("old-1");
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(mockedGetPermission).not.toHaveBeenCalled();
    expect(mockedUpdateOccurrence).toHaveBeenCalledWith("space-1", "occ-1", {
      notificationIds: [],
    });
  });

  it("no programa sin permiso granted y persiste el borrado de ids cancelados", async () => {
    mockedGetPermission.mockResolvedValue({ status: "denied", canAskAgain: false });

    await reconcileBillOccurrenceNotifications(
      "space-1",
      bill(),
      occurrence({ notificationIds: ["old-1"] })
    );

    expect(mockedCancel).toHaveBeenCalledWith("old-1");
    expect(mockedSchedule).not.toHaveBeenCalled();
    expect(mockedUpdateOccurrence).toHaveBeenCalledWith("space-1", "occ-1", {
      notificationIds: [],
    });
  });

  it("programa los recordatorios futuros correctos y persiste los ids nuevos", async () => {
    mockedSchedule.mockResolvedValueOnce("new-1").mockResolvedValueOnce("new-2");

    await reconcileBillOccurrenceNotifications(
      "space-1",
      bill({ reminderOffsetsDays: [1, 3] }),
      occurrence({ dueAt: new Date("2099-08-20T17:00:00.000Z"), notificationIds: ["old"] })
    );

    expect(mockedCancel).toHaveBeenCalledWith("old");
    expect(mockedSchedule).toHaveBeenCalledTimes(2);
    expect(mockedSchedule.mock.calls.map(([request]) => request.trigger)).toEqual([
      { type: "date", date: new Date("2099-08-19T17:00:00.000Z") },
      { type: "date", date: new Date("2099-08-17T17:00:00.000Z") },
    ]);
    expect(mockedSchedule.mock.calls[0][0].content).toEqual({
      title: "⚠︎ Vencimiento: Arriendo",
      body: expect.stringMatching(/^.+ · /),
      data: { personalBillSpace: "space-1", personalBillUser: "u1" },
    });
    expect(mockedUpdateOccurrence).toHaveBeenCalledWith("space-1", "occ-1", {
      notificationIds: ["new-1", "new-2"],
    });
  });
});
