import * as Notifications from "expo-notifications";
import { getBill } from "../../data/firebase/repositories/billsRepository";
import { getBillOccurrence } from "../../data/firebase/repositories/billOccurrencesRepository";
import type { BillOccurrence } from "../../models/BillOccurrence";
import { reconcileBillOccurrenceNotifications } from "./billOccurrenceNotifications";
import { setBillReminderOwner } from "./billReminderOwner";
import { getNotificationPermissionState } from "./notificationPermissions";
import { reconcileSpaceBillNotifications } from "./reconcileSpaceBillNotifications";

// Los documentos los comparten los dos teléfonos; los avisos programados son de cada uno.
const mockDocuments: Record<"bills" | "billOccurrences", Map<string, Record<string, unknown>>> = {
  bills: new Map(), billOccurrences: new Map(),
};
const mockUse = { reads: 0, writes: 0 };
let mockOnList: (() => Promise<void>) | undefined;
type Phone = Map<string, Notifications.NotificationRequestInput>;
let mockPhone: Phone;
let mockNextId = 0;

jest.mock("../../database", () => ({ database: {} }));
jest.mock("firebase/firestore", () => {
  const snapshot = (name: "bills" | "billOccurrences", id: string) => ({
    id, exists: () => mockDocuments[name].has(id), data: () => mockDocuments[name].get(id), ref: { path: `${name}/${id}` },
  });
  return {
    ...jest.requireActual("firebase/firestore"),
    collection: (_database: unknown, _spaces: string, _space: string, name: string) => name,
    doc: (_database: unknown, _spaces: string, _space: string, name: string, id: string) => ({ name, id }),
    query: (name: string) => name,
    orderBy: jest.fn(),
    getDocsFromServer: async (name: "bills" | "billOccurrences") => {
      const docs = [...mockDocuments[name].keys()].map((id) => snapshot(name, id));
      mockUse.reads += docs.length;
      if (name === "billOccurrences") await mockOnList?.();
      return { docs };
    },
    getDoc: async ({ name, id }: { name: "bills" | "billOccurrences"; id: string }) => {
      mockUse.reads += 1;
      return snapshot(name, id);
    },
    updateDoc: async ({ name, id }: { name: "bills" | "billOccurrences"; id: string }, patch: object) => {
      mockUse.writes += 1;
      mockDocuments[name].set(id, { ...mockDocuments[name].get(id), ...patch });
    },
  };
});
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: jest.fn(async () =>
    [...mockPhone].map(([identifier, request]) => ({ identifier, ...request }))),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { mockPhone.delete(id); }),
  scheduleNotificationAsync: jest.fn(async (request: Notifications.NotificationRequestInput) => {
    const id = `aviso-${++mockNextId}`;
    mockPhone.set(id, request);
    return id;
  }),
}));
jest.mock("./notificationPermissions", () => ({ getNotificationPermissionState: jest.fn() }));

const SPACE = "space-1";
const DUE = new Date("2099-08-20T17:00:00.000Z");
const common = { createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01"), schemaVersion: 2 };
const addBill = (id: string, overrides = {}) => mockDocuments.bills.set(id, {
  ...common, name: `Pago ${id}`, defaultAmountMinor: 100, currency: "COP", categoryId: "cat", recurrence: null,
  reminderOffsetsDays: [1], timezone: "America/Bogota", active: true, createdBy: "u1", ...overrides,
});
const addOccurrence = (id: string, billId: string, overrides = {}) => mockDocuments.billOccurrences.set(id, {
  ...common, billId, dueAt: DUE, amountMinor: 100, status: "scheduled", ...overrides,
});
const titles = (phone: Phone) => [...phone.values()].map(({ content }) => content.title).sort();
const start = (phone: Phone = mockPhone) => {
  mockPhone = phone;
  return reconcileSpaceBillNotifications(SPACE);
};
// Lo mismo que hace `payBillOccurrence` después de guardar.
const pay = async (id: string, phone: Phone = mockPhone) => {
  mockPhone = phone;
  mockDocuments.billOccurrences.set(id, { ...mockDocuments.billOccurrences.get(id), status: "paid" });
  const occurrence: BillOccurrence = await getBillOccurrence(SPACE, id);
  await reconcileBillOccurrenceNotifications(SPACE, await getBill(SPACE, occurrence.billId), occurrence);
};

beforeEach(async () => {
  mockDocuments.bills.clear();
  mockDocuments.billOccurrences.clear();
  mockPhone = new Map();
  mockOnList = undefined;
  jest.mocked(getNotificationPermissionState).mockReset().mockResolvedValue({ status: "granted", canAskAgain: true });
  jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockClear();
  await setBillReminderOwner("u1");
});

it("con dos teléfonos, cada uno conserva los suyos y un pago hecho deja de avisar en los dos", async () => {
  addBill("luz");
  addOccurrence("occ-luz", "luz");
  const [phoneA, phoneB]: Phone[] = [new Map(), new Map()];
  await start(phoneA);
  await start(phoneB);
  await start(phoneA);
  expect([titles(phoneA), titles(phoneB)]).toEqual([["Pago luz vence pronto"], ["Pago luz vence pronto"]]);

  await pay("occ-luz", phoneA);
  expect(phoneA.size).toBe(0);
  await start(phoneB);
  expect(phoneB.size).toBe(0);
});

it("abrir la app otra vez solo lee las listas: no escribe ni reprograma nada", async () => {
  for (let bill = 0; bill < 10; bill++) {
    addBill(`${bill}`);
    for (let month = 0; month < 6; month++) addOccurrence(`${bill}-${month}`, `${bill}`, month < 3 ? { status: "paid" } : {});
  }
  await start();
  expect(mockPhone.size).toBe(30);
  jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
  Object.assign(mockUse, { reads: 0, writes: 0 });
  await start();
  expect(mockUse).toEqual({ reads: 70, writes: 0 });
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});

it("cambia los de una versión anterior, aunque otro teléfono pisara sus identificadores", async () => {
  addBill("luz");
  addOccurrence("occ-luz", "luz", { notificationIds: ["de-otro-telefono"] });
  addOccurrence("occ-pagada", "luz", { status: "paid", notificationIds: [] });
  const old = (data: object): Notifications.NotificationRequestInput => ({ content: { title: "⚠︎ Vencimiento: luz", data: { ...data } }, trigger: null });
  mockPhone.set("viejo", old({ personalBillSpace: SPACE, personalBillUser: "u1" }));
  mockPhone.set("viejo-sin-persona", old({ personalBillSpace: SPACE }));
  mockPhone.set("compartido", old({ householdBillSpace: "casa", householdBillUser: "u1" }));
  await start();
  expect([...mockPhone.keys()]).toEqual(["compartido", expect.stringMatching(/^aviso-/)]);
  expect(titles(mockPhone)).toEqual(["Pago luz vence pronto", "⚠︎ Vencimiento: luz"]);
});

it("corrige los que cambiaron desde otro teléfono y retira los de pagos omitidos o que ya no existen", async () => {
  for (const id of ["luz", "agua", "gas"]) {
    addBill(id);
    addOccurrence(`occ-${id}`, id);
  }
  await start();
  addBill("luz", { name: "Energía", reminderOffsetsDays: [1, 3] });
  addOccurrence("occ-agua", "agua", { status: "skipped" });
  mockDocuments.bills.delete("gas");
  await start();
  expect(titles(mockPhone)).toEqual(["Energía vence pronto", "Energía vence pronto"]);
});

it("un pago creado o hecho mientras se lee la lista conserva el resultado más reciente", async () => {
  addBill("luz");
  addBill("agua");
  addOccurrence("occ-luz", "luz");
  mockOnList = async () => {
    mockOnList = undefined;
    addOccurrence("occ-agua", "agua");
    await reconcileBillOccurrenceNotifications(SPACE, await getBill(SPACE, "agua"), await getBillOccurrence(SPACE, "occ-agua"));
    await pay("occ-luz");
  };
  await start();
  expect(titles(mockPhone)).toEqual(["Pago agua vence pronto"]);
});

it("si la sesión cambia mientras lee, no programa los pagos de la anterior", async () => {
  addBill("luz");
  addOccurrence("occ-luz", "luz");
  mockOnList = () => setBillReminderOwner("u2");
  await start();
  expect(mockPhone.size).toBe(0);
});

it("un fallo al programar uno no deja sin aviso a los demás", async () => {
  for (const id of ["luz", "agua"]) {
    addBill(id);
    addOccurrence(`occ-${id}`, id);
  }
  jest.mocked(Notifications.scheduleNotificationAsync).mockRejectedValueOnce(new Error("nativo"));
  await expect(start()).rejects.toThrow("nativo");
  expect(titles(mockPhone)).toEqual(["Pago agua vence pronto"]);
});

it("sin permiso cancela los que hubiera y no programa", async () => {
  addBill("luz");
  addOccurrence("occ-luz", "luz");
  await start();
  jest.mocked(getNotificationPermissionState).mockResolvedValue({ status: "denied", canAskAgain: false });
  await start();
  expect(mockPhone.size).toBe(0);
});
