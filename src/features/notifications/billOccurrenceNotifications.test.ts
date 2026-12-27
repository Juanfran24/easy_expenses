import * as Notifications from "expo-notifications";
import { Bill } from "../../models/Bill";
import { BillOccurrence } from "../../models/BillOccurrence";
import { getNotificationPermissionState } from "./notificationPermissions";
import { setBillReminderOwner } from "./billReminderOwner";
import {
  cancelBillOccurrenceNotifications,
  planBillOccurrenceReminders,
  reconcileBillOccurrenceNotifications,
} from "./billOccurrenceNotifications";

// Los avisos programados en el teléfono, por identificador.
const mockPhone = new Map<string, Notifications.NotificationRequestInput>();
let mockNextId = 0;
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: jest.fn(async () =>
    [...mockPhone].map(([identifier, request]) => ({ identifier, ...request }))),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { mockPhone.delete(id); }),
  scheduleNotificationAsync: jest.fn(async (request: Notifications.NotificationRequestInput) => {
    mockPhone.set(`new-${++mockNextId}`, request);
  }),
}));
jest.mock("./notificationPermissions", () => ({
  getNotificationPermissionState: jest.fn(),
}));

const mockedSchedule = Notifications.scheduleNotificationAsync as jest.Mock;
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

const future = { dueAt: new Date("2099-08-20T17:00:00.000Z") };
const left = () => [...mockPhone.keys()];
// Programado por una versión que guardaba el identificador en la cuota, no la cuota en el aviso.
const addOld = (id: string) => mockPhone.set(id, {
  content: { title: "Anterior", data: { personalBillSpace: "space-1", personalBillUser: "u1" } }, trigger: null,
});

beforeEach(async () => {
  await setBillReminderOwner("u1");
  mockPhone.clear();
  mockNextId = 0;
  mockedSchedule.mockClear();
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
      { offsetDays: 0, triggerAt: new Date("2026-08-20T15:00:00.000Z") },
      { offsetDays: 1, triggerAt: new Date("2026-08-19T15:00:00.000Z") },
    ]);
  });

  it("suena a las 10:00 a. m. del día que toca en la zona del pago, sin importar a qué hora se creó", () => {
    const plan = (dueAt: string, now: string) => planBillOccurrenceReminders(
      bill({ reminderOffsetsDays: [0, 1] }), occurrence({ dueAt: new Date(dueAt) }), new Date(now),
    ).map(({ triggerAt }) => triggerAt.toISOString());

    // 11:30 p. m. del 31 de agosto en Bogotá: en UTC ya es septiembre.
    expect(plan("2026-09-01T04:30:00.000Z", "2026-08-01T00:00:00.000Z"))
      .toEqual(["2026-08-31T15:00:00.000Z", "2026-08-30T15:00:00.000Z"]);
    expect(plan("2026-09-01T17:00:00.000Z", "2026-08-01T00:00:00.000Z"))
      .toEqual(["2026-09-01T15:00:00.000Z", "2026-08-31T15:00:00.000Z"]);
    // Creado hoy a las 9:59 a. m. todavía suena; a las 10:00 ya no.
    expect(plan("2026-08-20T14:59:00.000Z", "2026-08-20T14:59:00.000Z")).toEqual(["2026-08-20T15:00:00.000Z"]);
    expect(plan("2026-08-20T15:00:00.000Z", "2026-08-20T15:00:00.000Z")).toEqual([]);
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
  it("programa los recordatorios futuros correctos y repetirlo no cambia nada", async () => {
    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence(future));

    expect(mockedSchedule.mock.calls.map(([request]) => request.trigger)).toEqual([
      { type: "date", date: new Date("2099-08-19T15:00:00.000Z"), channelId: "bill-reminders" },
      { type: "date", date: new Date("2099-08-17T15:00:00.000Z"), channelId: "bill-reminders" },
    ]);
    expect(mockedSchedule.mock.calls[0][0].content).toEqual({
      title: "Arriendo vence pronto",
      body: expect.stringMatching(/^.+ · /),
      data: {
        personalBillSpace: "space-1", personalBillUser: "u1", personalBillOccurrence: "occ-1", personalBillKey: expect.any(String),
      },
    });

    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence(future));
    expect(left()).toEqual(["new-1", "new-2"]);
  });

  it("el mismo día dice que vence hoy", async () => {
    await reconcileBillOccurrenceNotifications("space-1", bill({ reminderOffsetsDays: [0] }), occurrence(future));
    expect(mockedSchedule.mock.calls[0][0].content.title).toBe("Hoy vence Arriendo");
  });

  it("al cambiar la fecha, el monto o los días de aviso sustituye solo los de esa cuota", async () => {
    await reconcileBillOccurrenceNotifications("space-1", bill({ reminderOffsetsDays: [1] }), occurrence({ ...future, id: "occ-2" }));
    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence(future));
    await reconcileBillOccurrenceNotifications("space-1", bill({ reminderOffsetsDays: [1] }), occurrence({ ...future, amountMinor: 5 }));
    expect(left()).toEqual(["new-1", "new-4"]);
  });

  it.each(["paid", "skipped"] as const)("una cuota %s queda sin avisos, también los de una versión anterior", async (status) => {
    addOld("old-1");
    addOld("old-other");
    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence({ ...future, id: "occ-2" }));
    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence(future));
    await reconcileBillOccurrenceNotifications(
      "space-1", bill(), occurrence({ ...future, status, notificationIds: ["old-1", "de-otro-telefono"] }),
    );
    expect(left()).toEqual(["old-other", "new-1", "new-2"]);
  });

  it("sin permiso cancela los que hubiera y no programa", async () => {
    addOld("old-1");
    mockedGetPermission.mockResolvedValue({ status: "denied", canAskAgain: false });
    await reconcileBillOccurrenceNotifications("space-1", bill(), occurrence({ ...future, notificationIds: ["old-1"] }));
    expect(left()).toEqual([]);
  });
});

it("cancelBillOccurrenceNotifications retira los de las cuotas omitidas y deja los demás", async () => {
  addOld("old-1");
  for (const id of ["occ-1", "occ-2", "occ-3"]) {
    await reconcileBillOccurrenceNotifications("space-1", bill({ reminderOffsetsDays: [1] }), occurrence({ ...future, id }));
  }
  await cancelBillOccurrenceNotifications("space-1", [{ id: "occ-1", notificationIds: ["old-1"] }, { id: "occ-3" }]);
  expect(left()).toEqual(["new-2"]);
});
