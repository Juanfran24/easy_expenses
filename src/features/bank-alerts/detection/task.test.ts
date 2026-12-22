import * as SecureStore from "expo-secure-store";
import { setChannelEnabled, type BankAlertEvent } from "../../../../modules/bank-alerts";
import { subscribeDetectedDrafts } from "../drafts/draftEvents";
import * as draftStore from "../drafts/draftStore";
import { notifyPendingDrafts } from "../notification";
import { clearDetection, disableChannel, enableChannel } from "./settings";
import { handleBankAlert } from "./task";

const mockStore = new Map<string, string>();
// __esModule: without it each importer may get its own copy, and a spy would miss some.
jest.mock("expo-secure-store", () => ({
  __esModule: true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock("../../../../modules/bank-alerts", () => ({ setChannelEnabled: jest.fn(), setPushSources: jest.fn() }));
jest.mock("../notification", () => ({ notifyPendingDrafts: jest.fn(), syncPendingNotice: jest.fn() }));

// Anonymised texts from docs/qa/2026-12-20-diagnostico-push-bancario-s23.md
const NEQUI = "Te enviaron plata por Bre-B\nTe enviaron $4.000. Entra a tu app y revisa tu saldo.";
const NU = "Enviaste $4.000,00\nLe enviaste a ANA*** RIO****** PAZ***** GIL****** en su cuenta de Nequi S.A. CF.";
const scope = { uid: "u1", spaceId: "s1", timezone: "America/Bogota" };
const event = (over: Partial<BankAlertEvent> = {}): BankAlertEvent => ({
  channel: "push",
  text: NU,
  // Already December 21 in UTC, still December 20 in Bogota.
  receivedAt: Date.UTC(2026, 11, 21, 3, 36),
  receptionKey: "r1",
  sourceKey: "nu",
  ...over,
});
const drafts = () => draftStore.listDetectedDrafts("u1", "s1");

const changed = jest.fn();
let unsubscribe: () => void;
let consoleSpies: jest.SpyInstance[];
beforeEach(() => {
  jest.restoreAllMocks();
  jest.mocked(setChannelEnabled).mockClear();
  mockStore.clear();
  changed.mockReset();
  jest.mocked(notifyPendingDrafts).mockReset().mockResolvedValue(undefined);
  unsubscribe = subscribeDetectedDrafts(changed);
  consoleSpies = (["log", "info", "warn", "error"] as const)
    .map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));
});
afterEach(() => {
  unsubscribe();
  // Whatever happens, nothing is logged.
  for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
});

it.each([["Nu", NU], ["Nequi", NEQUI]])("%s crea un borrador con la fecha civil de Bogotá y avisa", async (_bank, text) => {
  await enableChannel(scope, "push");
  await handleBankAlert(event({ text }));
  const [saved, ...others] = await drafts();
  expect(others).toEqual([]);
  expect(saved.draft).toEqual({ amountMinor: 4_000, civilDate: "2026-12-20", civilTime: "22:36" });
  expect(jest.mocked(notifyPendingDrafts).mock.calls).toEqual([["u1", "s1", saved]]);
  expect(changed).toHaveBeenCalled();
});

it("pone la medianoche como 00:00", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event({ receivedAt: Date.UTC(2026, 11, 21, 5, 4) }));
  expect((await drafts())[0].draft).toMatchObject({ civilDate: "2026-12-21", civilTime: "00:04" });
});

it("no guarda el texto, el destinatario ni el canal", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event());
  const stored = [...mockStore.values()].join();
  expect(stored).not.toMatch(/ANA|Nequi|Enviaste/);
});

it.each([
  ["no hay registro", async () => undefined],
  ["el canal no tiene consentimiento", () => enableChannel(scope, "sms")],
  ["el canal se desactivó", async () => { await enableChannel(scope, "push"); await disableChannel("push"); }],
  ["el consentimiento es de otra versión", async () => {
    mockStore.set("bankAlertDetection.v1", JSON.stringify({ ...scope, channels: { push: { version: "v0", acceptedAt: 1 } } }));
  }],
])("no hace nada si %s", async (_case, arrange) => {
  await arrange();
  const save = jest.spyOn(draftStore, "saveDetectedDraft");
  await handleBankAlert(event());
  expect(save).not.toHaveBeenCalled();
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("la publicidad no crea nada", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event({ text: "Nu: Aprovecha $50.000 de descuento en tu primera compra" }));
  expect(await drafts()).toEqual([]);
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("Nu y Nequi sobre la misma operación dejan un borrador y un aviso, y refrescan la bandeja", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event());
  changed.mockClear();
  await handleBankAlert(event({ text: NEQUI, receptionKey: "r2", sourceKey: "nequi" }));
  expect(await drafts()).toHaveLength(1);
  expect(notifyPendingDrafts).toHaveBeenCalledTimes(1);
  // The second alert may have completed the draft.
  expect(changed).toHaveBeenCalled();
});

it("la misma recepción dos veces deja un borrador", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event());
  await handleBankAlert(event());
  expect(await drafts()).toHaveLength(1);
});

it.each(["getItemAsync", "setItemAsync"] as const)("no lanza si falla %s", async (method) => {
  await enableChannel(scope, "push");
  jest.spyOn(SecureStore, method).mockRejectedValue(new Error("keystore"));
  await expect(handleBankAlert(event())).resolves.toBeUndefined();
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("no lanza si falla el aviso, y el borrador queda en la bandeja", async () => {
  await enableChannel(scope, "push");
  jest.mocked(notifyPendingDrafts).mockRejectedValue(new Error("notifications"));
  await expect(handleBankAlert(event())).resolves.toBeUndefined();
  expect(await drafts()).toHaveLength(1);
  expect(changed).toHaveBeenCalled();
});

// The sign-out cleanup runs while the task is between its first read and the save.
const signOutBeforeSaving = (exceptUid: string | undefined, then: () => Promise<unknown> = async () => undefined) => {
  const save = draftStore.saveDetectedDraft;
  jest.spyOn(draftStore, "saveDetectedDraft").mockImplementationOnce(async (...args) => {
    await Promise.all([clearDetection({ exceptUid }), draftStore.clearDetectedDrafts({ exceptUid })]);
    await then();
    return save(...args);
  });
};

it("deshace el guardado si la sesión se cerró entretanto", async () => {
  await enableChannel(scope, "push");
  signOutBeforeSaving(undefined);
  await handleBankAlert(event());
  expect(await drafts()).toEqual([]);
  expect(mockStore.size).toBe(0);
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("deshace el guardado si entró otra cuenta, sin tocar los borradores de esa cuenta", async () => {
  await enableChannel(scope, "push");
  const other = { uid: "u2", spaceId: "s2", timezone: "America/Bogota" };
  const save = draftStore.saveDetectedDraft;
  signOutBeforeSaving("u2", async () => {
    await enableChannel(other, "push");
    await save({ uid: "u2", spaceId: "s2", draft: { civilDate: "2026-12-20", amountMinor: 9_000 } });
  });
  await handleBankAlert(event());
  expect(await drafts()).toEqual([]);
  expect(await draftStore.listDetectedDrafts("u2", "s2")).toHaveLength(1);
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

// The channel is turned off while the task is between its first read and the save.
const disableBeforeSaving = () => {
  const save = draftStore.saveDetectedDraft;
  jest.spyOn(draftStore, "saveDetectedDraft").mockImplementationOnce(async (...args) => {
    await disableChannel("push");
    return save(...args);
  });
};

it("si el canal se desactiva entretanto, quita solo el borrador nuevo y no avisa", async () => {
  await enableChannel(scope, "push");
  await enableChannel(scope, "sms");
  await handleBankAlert(event({ text: "Pagaste $9.000 a EPM", receptionKey: "r0" }));
  const before = await drafts();
  expect(before).toHaveLength(1);
  jest.mocked(notifyPendingDrafts).mockClear();
  disableBeforeSaving();
  await handleBankAlert(event());
  expect(await drafts()).toEqual(before);
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
  // No tombstone: the same purchase still gets in through the other channel.
  await handleBankAlert(event({ channel: "sms", receptionKey: "r2", sourceKey: "sms" }));
  expect(await drafts()).toHaveLength(2);
});

it("si el canal se desactiva entretanto y la alerta se unió a un borrador, no deshace nada", async () => {
  await enableChannel(scope, "push");
  await handleBankAlert(event());
  const before = await drafts();
  jest.mocked(notifyPendingDrafts).mockClear();
  disableBeforeSaving();
  await handleBankAlert(event({ text: NEQUI, receptionKey: "r2", sourceKey: "nequi" }));
  expect(await drafts()).toEqual(before);
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("si falla la segunda lectura, no lanza ni avisa, y el borrador sigue en la bandeja", async () => {
  await enableChannel(scope, "push");
  const save = draftStore.saveDetectedDraft;
  jest.spyOn(draftStore, "saveDetectedDraft").mockImplementationOnce(async (...args) => {
    const saved = await save(...args);
    jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("keystore"));
    return saved;
  });
  await expect(handleBankAlert(event())).resolves.toBeUndefined();
  expect(await drafts()).toHaveLength(1);
  expect(changed).toHaveBeenCalled();
  expect(notifyPendingDrafts).not.toHaveBeenCalled();
});

it("con una zona horaria inválida no lanza ni crea nada", async () => {
  await enableChannel({ ...scope, timezone: "Marte/Olympus" }, "push");
  await expect(handleBankAlert(event())).resolves.toBeUndefined();
  expect(await drafts()).toEqual([]);
});

it("con push aceptado en v1 apaga su captura sin leer el aviso, y sms sigue", async () => {
  const old = { version: "v1", acceptedAt: 1 };
  mockStore.set("bankAlertDetection.v1", JSON.stringify({ ...scope, channels: { push: old, sms: old } }));
  await handleBankAlert(event());
  expect(jest.mocked(setChannelEnabled).mock.calls).toEqual([["push", false]]);
  expect(await drafts()).toEqual([]);
  await handleBankAlert(event({ channel: "sms", receptionKey: "r2", sourceKey: "sms" }));
  expect(await drafts()).toHaveLength(1);
});

it("apaga un canal nativo que capturó sin consentimiento, sin tocar los aceptados", async () => {
  await enableChannel(scope, "sms");
  jest.mocked(setChannelEnabled).mockClear();
  await handleBankAlert(event());
  expect(jest.mocked(setChannelEnabled).mock.calls).toEqual([["push", false]]);
});
