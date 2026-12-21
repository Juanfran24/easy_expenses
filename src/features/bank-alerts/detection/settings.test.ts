import * as SecureStore from "expo-secure-store";

import { isChannelEnabled, setChannelEnabled } from "../../../../modules/bank-alerts";
import { clearDetection, disableChannel, enableChannel, readDetection } from "./settings";

const mockStore = new Map<string, string>();
// Plain functions (not jest.fn) so jest.spyOn(...).mockRestore() truly restores them.
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
const mockNative = new Map<string, boolean>();
jest.mock("../../../../modules/bank-alerts", () => ({
  setChannelEnabled: jest.fn(),
  isChannelEnabled: (channel: string) => mockNative.get(channel) ?? false,
}));

const KEY = "bankAlertDetection.v1";
const scope = { uid: "u1", spaceId: "s1", timezone: "America/Bogota" };
const consent = { version: "v1", acceptedAt: 1_000 };
const failNative = (when: boolean) => jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
  if (enabled === when) throw new Error("disk");
  mockNative.set(channel, enabled);
});

beforeEach(() => {
  jest.restoreAllMocks();
  mockStore.clear();
  mockNative.clear();
  jest.mocked(setChannelEnabled).mockReset()
    .mockImplementation((channel, enabled) => { mockNative.set(channel, enabled); });
});

describe("enableChannel", () => {
  it("guarda el consentimiento antes de activar la captura", async () => {
    jest.mocked(setChannelEnabled).mockImplementation((channel, enabled) => {
      if (enabled) expect(JSON.parse(mockStore.get(KEY)!).channels.push).toEqual(consent);
      mockNative.set(channel, enabled);
    });
    await enableChannel(scope, "push", 1_000);
    expect(await readDetection()).toEqual({ ...scope, channels: { push: consent } });
    expect(isChannelEnabled("push")).toBe(true);
  });

  it("conserva el otro canal de la misma cuenta y actualiza la zona horaria", async () => {
    await enableChannel(scope, "push", 1_000);
    await enableChannel({ ...scope, timezone: "America/Lima" }, "sms", 2_000);
    expect(await readDetection()).toEqual({
      ...scope,
      timezone: "America/Lima",
      channels: { push: consent, sms: { version: "v1", acceptedAt: 2_000 } },
    });
  });

  it("no hereda los canales de otra cuenta", async () => {
    await enableChannel(scope, "push", 1_000);
    await enableChannel({ ...scope, uid: "u2", spaceId: "s2" }, "sms", 1_000);
    expect(await readDetection()).toMatchObject({ uid: "u2", channels: { sms: consent } });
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
    expect((await readDetection())?.channels).toEqual({ sms: consent });
    expect(isChannelEnabled("push")).toBe(false);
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
    mockStore.set(KEY, JSON.stringify({ ...scope, channels: { push: { version: "v0", acceptedAt: 1 }, sms: consent } }));
    expect(await readDetection()).toEqual({ ...scope, channels: { sms: consent } });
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
    expect(await readDetection()).toEqual({ ...scope, channels: { push: consent } });
    expect(isChannelEnabled("push")).toBe(true);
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

  it("con la sesión abierta, un fallo de lectura no desactiva nada", async () => {
    await enableChannel(scope, "push");
    jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("keystore"));
    await expect(clearDetection({ exceptUid: "u1" })).rejects.toThrow("keystore");
    expect(isChannelEnabled("push")).toBe(true);
    expect(await readDetection()).not.toBeNull();
  });
});
