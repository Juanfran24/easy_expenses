import * as Notifications from "expo-notifications";
import type { Bill } from "../../models/Bill";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { reconcileHouseholdBillReminders } from "./householdBillReminders";
import { getNotificationPermissionState } from "./notificationPermissions";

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
jest.mock("./notificationPermissions", () => ({ getNotificationPermissionState: jest.fn() }));

const bill = {
  id: "bill-1", name: "Internet", currency: "COP", reminderOffsetsDays: [1], timezone: "America/Bogota", active: true,
} as Bill;
const occurrence = (id: string, status: BillOccurrence["status"] = "scheduled") => ({
  id, billId: "bill-1", dueAt: new Date("2099-08-20T17:00:00.000Z"), amountMinor: 100, status,
}) as BillOccurrence;
const left = () => [...mockPhone.keys()];

it("pone al día solo los de ese espacio y esa persona, sin repetir los que ya están", async () => {
  jest.mocked(getNotificationPermissionState).mockResolvedValue({ status: "granted", canAskAgain: true });
  for (const [id, data] of Object.entries({
    "sin-clave": { householdBillSpace: "casa", householdBillUser: "u1" },
    "otro-espacio": { householdBillSpace: "oficina", householdBillUser: "u1" },
    "otra-persona": { householdBillSpace: "casa", householdBillUser: "u2" },
    personal: { personalBillSpace: "casa", personalBillUser: "u1" },
  })) mockPhone.set(id, { content: { data }, trigger: null });
  const reconcile = (occurrences: BillOccurrence[], current = true) =>
    reconcileHouseholdBillReminders("u1", "casa", [bill], occurrences, () => current);

  await reconcile([occurrence("occ-1"), occurrence("occ-2")]);
  const others = ["otro-espacio", "otra-persona", "personal"];
  expect(left()).toEqual([...others, "new-1", "new-2"]);
  expect(mockPhone.get("new-1")?.content.data).toEqual({
    householdBillSpace: "casa", householdBillUser: "u1", householdBillKey: expect.stringContaining("occ-1"),
  });

  await reconcile([], false);
  await reconcile([occurrence("occ-1"), occurrence("occ-2", "paid")]);
  expect(left()).toEqual([...others, "new-1"]);
});
