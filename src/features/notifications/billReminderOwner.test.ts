import * as Notifications from "expo-notifications";
import { updateBillOccurrence } from "../../data/firebase/repositories/billOccurrencesRepository";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { reconcileBillOccurrenceNotifications } from "./billOccurrenceNotifications";
import { setBillReminderOwner } from "./billReminderOwner";
import { getNotificationPermissionState } from "./notificationPermissions";

// Los avisos programados en el teléfono, por identificador.
const mockScheduled = new Map<string, Record<string, unknown>>();
let mockNextId = 0;
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: jest.fn(async () =>
    [...mockScheduled].map(([identifier, data]) => ({ identifier, content: { data } }))),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { mockScheduled.delete(id); }),
  scheduleNotificationAsync: jest.fn(async ({ content }: { content: { data: Record<string, unknown> } }) => {
    const id = `new-${++mockNextId}`;
    mockScheduled.set(id, content.data);
    return id;
  }),
}));
jest.mock("../../data/firebase/repositories/billOccurrencesRepository", () => ({
  updateBillOccurrence: jest.fn().mockResolvedValue({ id: "occ-1" }),
}));
jest.mock("./notificationPermissions", () => ({ getNotificationPermissionState: jest.fn() }));

const bill = {
  id: "bill-1", name: "Arriendo", currency: "COP", reminderOffsetsDays: [1], timezone: "America/Bogota",
} as Bill;
const occurrence = {
  id: "occ-1", billId: "bill-1", dueAt: new Date("2099-08-20T17:00:00.000Z"), amountMinor: 800_000, status: "scheduled",
} as BillOccurrence;
const left = () => [...mockScheduled.keys()];

beforeEach(() => {
  mockNextId = 0;
  mockScheduled.clear();
  Object.entries({
    "own-personal": { personalBillSpace: "space-1", personalBillUser: "u1" },
    "own-household": { householdBillSpace: "home-1", householdBillUser: "u1" },
    "other-personal": { personalBillSpace: "space-2", personalBillUser: "u2" },
    "other-household": { householdBillSpace: "home-1", householdBillUser: "u2" },
    // Programados por versiones que no guardaban de quién eran.
    "old-own": { personalBillSpace: "space-1" },
    "old-other": { personalBillSpace: "space-2" },
    "old-bare": {},
  }).forEach(([id, data]) => mockScheduled.set(id, data));
  jest.mocked(updateBillOccurrence).mockClear();
  jest.mocked(getNotificationPermissionState).mockReset().mockResolvedValue({ status: "granted", canAskAgain: true });
});

it("sin sesión no queda ningún recordatorio", async () => {
  await setBillReminderOwner(undefined);
  expect(left()).toEqual([]);
});

it("al entrar cancela los de otra persona y espera a conocer el Personal para los que no dicen de quién son", async () => {
  await setBillReminderOwner("u1");
  expect(left()).toEqual(["own-personal", "own-household", "old-own", "old-other", "old-bare"]);
  await setBillReminderOwner("u1", "space-1");
  expect(left()).toEqual(["own-personal", "own-household", "old-own"]);
});

it("un fallo al cancelar uno no deja los demás", async () => {
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockRejectedValueOnce(new Error("nativo"));
  await expect(setBillReminderOwner(undefined)).rejects.toThrow("nativo");
  expect(left()).toHaveLength(1);
});

it("al volver a entrar, reconciliar los programa de nuevo a nombre de la persona", async () => {
  await setBillReminderOwner(undefined);
  await setBillReminderOwner("u1");
  await reconcileBillOccurrenceNotifications("space-1", bill, { ...occurrence, notificationIds: ["own-personal"] });
  expect([...mockScheduled.values()]).toEqual([{ personalBillSpace: "space-1", personalBillUser: "u1" }]);
});

it.each([
  ["se cierra", undefined],
  ["pasa a otra persona", "u2"],
])("si la sesión %s mientras se programa, no queda ninguno de la anterior", async (_how, next) => {
  mockScheduled.clear();
  await setBillReminderOwner("u1");
  let answer!: () => void;
  jest.mocked(getNotificationPermissionState).mockReturnValueOnce(new Promise((resolve) => {
    answer = () => resolve({ status: "granted", canAskAgain: true });
  }));
  const programming = reconcileBillOccurrenceNotifications("space-1", bill, occurrence);
  const leaving = setBillReminderOwner(next);
  answer();
  await Promise.all([programming, leaving]);
  expect(left()).toEqual([]);
});
