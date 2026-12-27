import * as SecureStore from "expo-secure-store";

import { isChannelEnabled, setChannelEnabled, setPushSources } from "../../../../modules/bank-alerts";
import {
  clearDetection, completeActivation, disableChannel, enableChannel, holdForAccess, readDetection, setBankChosen,
  stopUnconsentedChannels,
} from "./settings";

const mockStore = new Map<string, string>();
// Plain functions (not jest.fn) so jest.spyOn(...).mockRestore() truly restores them.
// __esModule: without it each importer may get its own copy, and a spy would miss some.
jest.mock("expo-secure-store", () => ({
  __esModule: true,
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
const mockNative = new Map<string, boolean>();
let mockSources: string[] = [];
jest.mock("../../../../modules/bank-alerts", () => ({
  setChannelEnabled: jest.fn(),
  isChannelEnabled: (channel: string) => mockNative.get(channel) ?? false,
  setPushSources: jest.fn(),
  enabledPushSources: () => mockSources,
}));

const KEY = "bankAlertDetection.v1";
const scope = { uid: "u1", spaceId: "s1", timezone: "America/Bogota" };
const pushConsent = { version: "v2", acceptedAt: 1_000 };
const smsConsent = { version: "v1", acceptedAt: 1_000 };
const failNative = (when: boolean) => jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
  if (enabled === when) throw new Error("disk");
  mockNative.set(channel, enabled);
});

beforeEach(() => {
  jest.restoreAllMocks();
  mockStore.clear();
  mockNative.clear();
  mockSources = [];
  jest.mocked(setPushSources).mockReset().mockImplementation((packages) => { mockSources = packages; });
  jest.mocked(setChannelEnabled).mockReset()
    .mockImplementation((channel, enabled) => { mockNative.set(channel, enabled); });
});

describe("enableChannel", () => {
  it("guarda el consentimiento antes de activar la captura", async () => {
    jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
      if (enabled) expect(JSON.parse(mockStore.get(KEY)!).channels.push).toEqual(pushConsent);
      mockNative.set(channel, enabled);
    });
    await enableChannel(scope, "push", 1_000);
    expect(await readDetection()).toEqual({ ...scope, channels: { push: pushConsent } });
    expect(isChannelEnabled("push")).toBe(true);
  });

  it("conserva el otro canal de la misma cuenta y actualiza la zona horaria", async () => {
    await enableChannel(scope, "push", 1_000);
    await enableChannel({ ...scope, timezone: "America/Lima" }, "sms", 2_000);
    expect(await readDetection()).toEqual({
      ...scope,
      timezone: "America/Lima",
      channels: { push: pushConsent, sms: { version: "v1", acceptedAt: 2_000 } },
    });
  });

  it("no hereda los canales de otra cuenta", async () => {
    await enableChannel(scope, "push", 1_000);
    await enableChannel({ ...scope, uid: "u2", spaceId: "s2" }, "sms", 1_000);
    expect(await readDetection()).toMatchObject({ uid: "u2", channels: { sms: smsConsent } });
    expect((await readDetection())?.channels.push).toBeUndefined();
    expect(isChannelEnabled("push")).toBe(false);
  });

  it.each(["getItemAsync", "setItemAsync"] as const)("si falla %s, el canal nativo queda desactivado", async (method) => {
    mockNative.set("push", true);
    jest.spyOn(SecureStore, method).mockRejectedValue(new Error("keystore"));
    await expect(enableChannel(scope, "push")).rejects.toThrow("keystore");
    expect(isChannelEnabled("push")).toBe(false);
  });

  it("si falla la activación nativa, retira el consentimiento recién guardado", async () => {
    await enableChannel(scope, "sms", 1_000);
    failNative(true);
    await expect(enableChannel(scope, "push")).rejects.toThrow("disk");
    expect((await readDetection())?.channels).toEqual({ sms: smsConsent });
    expect(isChannelEnabled("push")).toBe(false);
  });
});

it("si fallan la activación nativa y la retirada del consentimiento, el canal queda apagado y se informa del fallo nativo", async () => {
  jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
    if (enabled) {
      jest.spyOn(SecureStore, "setItemAsync").mockRejectedValue(new Error("keystore"));
      throw new Error("disk");
    }
    mockNative.set(channel, enabled);
  });
  mockNative.set("push", true);
  await expect(enableChannel(scope, "push")).rejects.toThrow("disk");
  expect(isChannelEnabled("push")).toBe(false);
});

describe("activación a la espera del acceso de Android", () => {
  const DAY = 24 * 60 * 60 * 1000;

  it("no cuenta como canal aceptado y apaga la captura; al completarla conserva la fecha", async () => {
    mockNative.set("push", true);
    await holdForAccess(scope, "push", 1_000);
    expect(await readDetection()).toEqual({ ...scope, channels: {}, awaitingAccess: { push: { ...pushConsent, since: 1_000 } } });
    expect(isChannelEnabled("push")).toBe(false);
    await completeActivation("u1", "push", 1_000 + DAY);
    expect(await readDetection()).toEqual({ ...scope, channels: { push: pushConsent } });
    expect(isChannelEnabled("push")).toBe(true);
  });

  it("volver a pedir el acceso renueva el plazo, no la fecha del consentimiento", async () => {
    await enableChannel(scope, "push", 1_000);
    await holdForAccess(scope, "push", 5_000, 1_000);
    expect((await readDetection())?.awaitingAccess).toEqual({ push: { ...pushConsent, since: 5_000 } });
    expect(isChannelEnabled("push")).toBe(false);
  });

  it.each([
    ["es de otra cuenta", "u2", 2_000],
    ["caducó", "u1", 1_001 + DAY],
    ["el reloj retrocedió", "u1", 999],
  ])("no la completa si %s", async (_case, uid, now) => {
    await holdForAccess(scope, "push", 1_000);
    await completeActivation(uid, "push", now);
    expect(isChannelEnabled("push")).toBe(false);
    expect((await readDetection())?.channels).toEqual({});
  });

  it("no completa nada sin la marca, aunque haya consentimiento", async () => {
    await enableChannel(scope, "push", 1_000);
    mockNative.set("push", false);
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);
  });

  it.each([
    ["desactivar", () => disableChannel("push")],
    ["cerrar sesión", () => clearDetection({ exceptUid: undefined })],
    ["cambiar de cuenta", () => clearDetection({ exceptUid: "u2" })],
  ])("%s borra la marca", async (_case, clear) => {
    await holdForAccess(scope, "push", 1_000);
    await clear();
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);
    expect((await readDetection())?.awaitingAccess?.push).toBeUndefined();
  });

  it.each([["caducada", 1_001 + DAY], ["con fecha futura", 999]])("borra la marca %s, así que no revive si cambia el reloj", async (_case, now) => {
    await holdForAccess(scope, "push", 1_000);
    await completeActivation("u1", "push", now);
    expect((await readDetection())?.awaitingAccess).toBeUndefined();
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);
  });

  it("si al desactivar no se puede escribir, borra el registro entero", async () => {
    await holdForAccess(scope, "push", 1_000);
    jest.spyOn(SecureStore, "setItemAsync").mockRejectedValue(new Error("keystore"));
    await disableChannel("push");
    expect(await readDetection()).toBeNull();
  });

  it.each([
    ["aceptado", () => enableChannel(scope, "sms", 1_000)],
    ["a la espera", () => holdForAccess(scope, "sms", 1_000)],
  ])("si al desactivar no se puede escribir y queda otro canal %s, no borra el registro", async (_case, prepare) => {
    await prepare();
    await holdForAccess(scope, "push", 1_000);
    const write = jest.spyOn(SecureStore, "setItemAsync").mockRejectedValue(new Error("keystore"));
    await expect(disableChannel("push")).rejects.toThrow("keystore");
    expect((await readDetection())?.awaitingAccess?.push).toBeDefined();
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);

    // Once it can write, the leftover mark goes away.
    write.mockRestore();
    await completeActivation("u1", "push", 2_000);
    expect((await readDetection())?.awaitingAccess?.push).toBeUndefined();
  });

  it.each([
    ["desactivar", () => disableChannel("push")],
    ["cerrar sesión", () => clearDetection({ exceptUid: undefined })],
    ["cambiar de cuenta", () => clearDetection({ exceptUid: "u2" })],
  ])("si falla todo al %s, la marca no enciende el canal hasta aceptar de nuevo", async (_case, withdraw) => {
    await holdForAccess(scope, "push", 1_000);
    const write = jest.spyOn(SecureStore, "setItemAsync").mockRejectedValue(new Error("keystore"));
    const remove = jest.spyOn(SecureStore, "deleteItemAsync").mockRejectedValue(new Error("keystore"));
    await expect(withdraw()).rejects.toThrow("keystore");
    expect((await readDetection())?.awaitingAccess?.push).toBeDefined();
    write.mockRestore();
    remove.mockRestore();
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);

    await holdForAccess(scope, "push", 3_000);
    await completeActivation("u1", "push", 4_000);
    expect(isChannelEnabled("push")).toBe(true);
  });

  it("activar un canal conserva la espera del otro", async () => {
    await holdForAccess(scope, "sms", 1_000);
    await enableChannel(scope, "push", 1_000);
    expect(await readDetection()).toEqual({ ...scope, channels: { push: pushConsent }, awaitingAccess: { sms: { ...smsConsent, since: 1_000 } } });
  });
});

describe("stopUnconsentedChannels", () => {
  it("apaga solo los canales sin consentimiento", async () => {
    await enableChannel(scope, "push");
    mockNative.set("sms", true);
    await stopUnconsentedChannels();
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([true, false]);
  });

  it("no apaga un canal que se está activando", async () => {
    const enabling = enableChannel(scope, "push");
    await stopUnconsentedChannels();
    await enabling;
    expect(isChannelEnabled("push")).toBe(true);
  });
});

describe("readDetection", () => {
  it.each([
    ["no hay registro", undefined],
    ["no es JSON", "{"],
    ["le faltan campos", JSON.stringify({ uid: "u1", channels: {} })],
  ])("devuelve null si %s", async (_case, raw) => {
    if (raw !== undefined) mockStore.set(KEY, raw);
    expect(await readDetection()).toBeNull();
  });

  it("ignora un consentimiento de otra versión", async () => {
    mockStore.set(KEY, JSON.stringify({ ...scope, channels: { push: { version: "v0", acceptedAt: 1 }, sms: smsConsent } }));
    expect(await readDetection()).toEqual({ ...scope, channels: { sms: smsConsent } });
  });

  it.each([
    ["push", "v1"],
    ["sms", "v2"],
  ])("cada canal tiene su versión: %s %s no cuenta, ni activo ni a la espera", async (channel, version) => {
    const old = { version, acceptedAt: 1 };
    mockStore.set(KEY, JSON.stringify({ ...scope, channels: { [channel]: old }, awaitingAccess: { [channel]: { ...old, since: 1 } } }));
    expect(await readDetection()).toEqual({ ...scope, channels: {} });
  });

  it("espera a que termine una limpieza en curso", async () => {
    await enableChannel(scope, "push");
    const clearing = clearDetection({ exceptUid: undefined });
    expect(await readDetection()).toBeNull();
    await clearing;
  });
});

describe("disableChannel", () => {
  it("detiene la captura y retira solo ese consentimiento, sin perder la sesión", async () => {
    await enableChannel(scope, "push", 1_000);
    await disableChannel("push");
    expect(isChannelEnabled("push")).toBe(false);
    expect(await readDetection()).toEqual({ ...scope, channels: {} });
  });

  it("retira el consentimiento aunque falle la parte nativa, y avisa del error", async () => {
    await enableChannel(scope, "push");
    failNative(false);
    await expect(disableChannel("push")).rejects.toThrow("disk");
    expect((await readDetection())?.channels).toEqual({});
  });

  it("detiene la captura aunque falle el almacén, y avisa del error", async () => {
    await enableChannel(scope, "push");
    jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));
    await expect(disableChannel("push")).rejects.toThrow("keystore");
    expect(isChannelEnabled("push")).toBe(false);
  });
});

describe("clearDetection", () => {
  it("al cerrar sesión borra el registro y desactiva los canales", async () => {
    await enableChannel(scope, "push");
    await enableChannel(scope, "sms");
    await clearDetection({ exceptUid: undefined });
    expect(mockStore.has(KEY)).toBe(false);
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([false, false]);
  });

  it("al cambiar de cuenta borra el registro de la anterior", async () => {
    await enableChannel(scope, "push");
    await clearDetection({ exceptUid: "u2" });
    expect(await readDetection()).toBeNull();
    expect(isChannelEnabled("push")).toBe(false);
  });

  it("al restaurar la misma sesión conserva el registro y los canales", async () => {
    await enableChannel(scope, "push", 1_000);
    await clearDetection({ exceptUid: "u1" });
    expect(await readDetection()).toEqual({ ...scope, channels: { push: pushConsent } });
    expect(isChannelEnabled("push")).toBe(true);
  });

  // The upgraded app, at start with a session: the old disclosure named two banks.
  it.each([
    ["activo", { channels: { push: smsConsent, sms: smsConsent } }],
    ["a la espera del acceso", { channels: { sms: smsConsent }, awaitingAccess: { push: { ...smsConsent, since: 1_000 } } }],
  ])("apaga push con un consentimiento v1 %s y conserva sms", async (_case, stored) => {
    mockStore.set(KEY, JSON.stringify({ ...scope, ...stored }));
    mockNative.set("push", true);
    mockNative.set("sms", true);
    await clearDetection({ exceptUid: "u1" });
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([false, true]);
    await completeActivation("u1", "push", 2_000);
    expect(isChannelEnabled("push")).toBe(false);
    expect(await readDetection()).toEqual({ ...scope, channels: { sms: smsConsent } });
  });

  it("desactiva un canal nativo que quedó encendido sin consentimiento", async () => {
    await enableChannel(scope, "push");
    mockNative.set("sms", true);
    await clearDetection({ exceptUid: "u1" });
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([true, false]);
  });

  it("borra el consentimiento aunque falle la parte nativa, y avisa del error", async () => {
    await enableChannel(scope, "push");
    failNative(false);
    await expect(clearDetection({ exceptUid: undefined })).rejects.toThrow("disk");
    expect(mockStore.has(KEY)).toBe(false);
  });

  it("al cerrar sesión desactiva los canales aunque el almacén no lea ni borre, y avisa del error", async () => {
    await enableChannel(scope, "push");
    jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));
    jest.spyOn(SecureStore, "deleteItemAsync").mockRejectedValue(new Error("keystore"));
    await expect(clearDetection({ exceptUid: undefined })).rejects.toThrow("keystore");
    expect(isChannelEnabled("push")).toBe(false);
  });

  it("con la sesión abierta, un fallo de lectura aislado no cambia nada", async () => {
    await enableChannel(scope, "push");
    jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("keystore"));
    await clearDetection({ exceptUid: "u1" });
    expect(isChannelEnabled("push")).toBe(true);
    expect((await readDetection())?.channels.push).toBeDefined();
  });

  it("con la sesión abierta, si la lectura falla dos veces apaga los canales, conserva el registro y avisa", async () => {
    await enableChannel(scope, "push");
    mockNative.set("sms", true);
    jest.spyOn(SecureStore, "getItemAsync")
      .mockRejectedValueOnce(new Error("keystore")).mockRejectedValueOnce(new Error("keystore"));
    await expect(clearDetection({ exceptUid: "u1" })).rejects.toThrow("keystore");
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([false, false]);
    expect((await readDetection())?.channels.push).toBeDefined();
  });

  it("al cerrar sesión apaga los canales de inmediato, y otra vez tras una activación en curso", async () => {
    await enableChannel(scope, "push");
    const enabling = enableChannel(scope, "sms");
    const clearing = clearDetection({ exceptUid: undefined });
    expect(isChannelEnabled("push")).toBe(false);
    await Promise.all([enabling, clearing]);
    expect([isChannelEnabled("push"), isChannelEnabled("sms")]).toEqual([false, false]);
  });
});

describe("bancos elegidos", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const NU = "com.nu.production";
  const NEQUI = "com.nequi.MobileApp";
  const failSources = () => jest.mocked(setPushSources).mockImplementation(() => { throw new Error("banks"); });

  it("se guardan antes de activar la captura", async () => {
    jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
      if (enabled) expect(mockSources).toEqual([NU]);
      mockNative.set(channel, enabled);
    });
    await enableChannel(scope, "push", 1_000, [NU]);
    expect(isChannelEnabled("push")).toBe(true);
  });

  it("se guardan al esperar el acceso y siguen al completar la activación", async () => {
    await holdForAccess(scope, "push", 1_000, 1_000, [NU]);
    expect(mockSources).toEqual([NU]);
    await completeActivation("u1", "push", 2_000);
    expect(mockSources).toEqual([NU]);
    expect(isChannelEnabled("push")).toBe(true);
  });

  it.each([
    ["activar", () => enableChannel(scope, "push", 1_000, [NU])],
    ["esperar el acceso", () => holdForAccess(scope, "push", 1_000, 1_000, [NU])],
  ])("si no se pueden guardar al %s, no se activa ni queda pendiente", async (_case, accept) => {
    failSources();
    await expect(accept()).rejects.toThrow("banks");
    expect(isChannelEnabled("push")).toBe(false);
    expect(await readDetection()).toBeNull();
  });

  it.each([
    ["activar", () => enableChannel(scope, "push", 1_000, [NU])],
    ["esperar el acceso", () => holdForAccess(scope, "push", 1_000, 1_000, [NU])],
  ])("si no se puede guardar el consentimiento al %s, no quedan elegidos", async (_case, accept) => {
    jest.spyOn(SecureStore, "setItemAsync").mockRejectedValue(new Error("keystore"));
    await expect(accept()).rejects.toThrow("keystore");
    expect(setPushSources).toHaveBeenCalledWith([NU]);
    expect(mockSources).toEqual([]);
  });

  // Otherwise the mark of an earlier attempt would turn the channel on with no banks.
  it.each([
    ["activar", () => enableChannel(scope, "push", 2_000, [NU])],
    ["esperar el acceso", () => holdForAccess(scope, "push", 2_000, 2_000, [NU])],
  ])("si falla al %s, una espera anterior no enciende el canal sin bancos", async (_case, accept) => {
    await holdForAccess(scope, "push", 1_000, 1_000, [NU]);
    failSources();
    await expect(accept()).rejects.toThrow("banks");
    await completeActivation("u1", "push", 3_000);
    expect(isChannelEnabled("push")).toBe(false);
  });

  it("si la activación pendiente falla y retira el consentimiento, no quedan elegidos", async () => {
    await holdForAccess(scope, "push", 1_000, 1_000, [NU]);
    failNative(true);
    await expect(completeActivation("u1", "push", 2_000)).rejects.toThrow("disk");
    expect((await readDetection())?.channels).toEqual({});
    expect(mockSources).toEqual([]);
  });

  it.each([
    ["desactivar", () => disableChannel("push")],
    ["cerrar sesión", () => clearDetection({ exceptUid: undefined })],
    ["cambiar de cuenta", () => clearDetection({ exceptUid: "u2" })],
    ["caducar la espera", () => completeActivation("u1", "push", 1_001 + DAY)],
  ])("se borran al %s", async (_case, end) => {
    await holdForAccess(scope, "push", 1_000, 1_000, [NU]);
    expect(mockSources).toEqual([NU]);
    await end();
    expect(mockSources).toEqual([]);
  });

  it("se conservan al restaurar la sesión, con el canal activo o a la espera, y al apagar SMS", async () => {
    await enableChannel(scope, "push", 1_000, [NU]);
    await clearDetection({ exceptUid: "u1" });
    await disableChannel("sms");
    expect(mockSources).toEqual([NU]);
    await holdForAccess(scope, "push", 2_000, 1_000);
    await clearDetection({ exceptUid: "u1" });
    expect(mockSources).toEqual([NU]);
  });

  it("al abrir la app se borran si ya no hay consentimiento", async () => {
    mockStore.set(KEY, JSON.stringify({ ...scope, channels: { push: smsConsent } }));
    mockSources = [NU];
    await clearDetection({ exceptUid: "u1" });
    expect(mockSources).toEqual([]);
  });

  it.each([
    ["desactivar", () => disableChannel("push")],
    ["cerrar sesión", () => clearDetection({ exceptUid: undefined })],
  ])("si no se pueden borrar al %s, el canal se apaga y el consentimiento se retira igual", async (_case, end) => {
    await enableChannel(scope, "push", 1_000, [NU]);
    failSources();
    await expect(end()).rejects.toThrow("banks");
    expect(isChannelEnabled("push")).toBe(false);
    expect((await readDetection())?.channels.push).toBeUndefined();
  });

  it("elegir o quitar uno conserva los demás", async () => {
    await enableChannel(scope, "push", 1_000, [NU]);
    await setBankChosen("u1", NEQUI, true);
    expect(mockSources).toEqual([NU, NEQUI]);
    await setBankChosen("u1", NU, false);
    expect(mockSources).toEqual([NEQUI]);
  });

  it.each([
    ["otra cuenta", "u2", () => undefined],
    ["un canal ya apagado", "u1", () => disableChannel("push")],
  ])("no cambia la elección para %s", async (_case, uid, prepare) => {
    await enableChannel(scope, "push", 1_000, [NU]);
    await prepare();
    const before = mockSources;
    await setBankChosen(uid, NEQUI, true);
    expect(mockSources).toBe(before);
  });
});
