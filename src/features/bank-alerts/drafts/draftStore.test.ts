import * as SecureStore from "expo-secure-store";

import type { BankAlertDraft } from "../parseBankAlert";
import {
  clearDetectedDrafts,
  consumeDetectedDraft,
  getDetectedDraft,
  listDetectedDrafts,
  saveDetectedDraft,
} from "./draftStore";
import { crossChannelSignature } from "./signature";

const mockStore = new Map<string, string>();
// Plain functions (not jest.fn) so jest.spyOn(...).mockRestore() truly restores them.
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => {
    mockStore.set(k, v);
  },
  deleteItemAsync: async (k: string) => {
    mockStore.delete(k);
  },
}));

const KEY = "bankAlertDrafts.v1";
const MIN = 60_000;
const H = 3600_000;
const T0 = 1_800_000_000_000;

const draft = (over: Partial<BankAlertDraft> = {}): BankAlertDraft => ({
  civilDate: "2026-12-19",
  civilTime: "10:15",
  merchant: "Tienda",
  amountMinor: 1_500_000,
  ...over,
});

const input = (over: Record<string, unknown> = {}) => ({
  uid: "u1",
  spaceId: "s1",
  draft: draft(),
  ...over,
});

beforeEach(() => {
  mockStore.clear();
  jest.restoreAllMocks();
});

describe("draftStore", () => {
  it("guarda y lista un borrador vigente del mismo uid y espacio", async () => {
    const saved = await saveDetectedDraft(input(), T0);
    expect(saved?.id).toMatch(/^[A-Za-z0-9]{20}$/);
    const list = await listDetectedDrafts("u1", "s1", T0 + 1);
    expect(list).toHaveLength(1);
    expect(list[0].draft.amountMinor).toBe(1_500_000);
  });

  it("no lista borradores de otro uid ni de otro espacio", async () => {
    await saveDetectedDraft(input(), T0);
    expect(await listDetectedDrafts("u2", "s1", T0)).toEqual([]);
    expect(await listDetectedDrafts("u1", "s2", T0)).toEqual([]);
  });

  it("vence a las 72 horas", async () => {
    const saved = await saveDetectedDraft(input(), T0);
    expect(await listDetectedDrafts("u1", "s1", T0 + 72 * H)).toHaveLength(1);
    expect(await listDetectedDrafts("u1", "s1", T0 + 72 * H + 1)).toEqual([]);
    expect(await getDetectedDraft(saved!.id, "u1", "s1", T0 + 72 * H + 1)).toBeNull();
  });

  it("descarta la misma recepción dentro de 10 minutos y la acepta a los 10 min + 1 ms", async () => {
    const a = input({ receptionKey: "k", draft: draft({ amountMinor: 1 }) });
    const b = input({ receptionKey: "k", draft: draft({ amountMinor: 2, civilTime: "11:00" }) });
    expect(await saveDetectedDraft(a, T0)).not.toBeNull();
    expect(await saveDetectedDraft(b, T0 + 10 * MIN)).toBeNull();
    expect(await saveDetectedDraft(b, T0 + 10 * MIN + 1)).not.toBeNull();
  });

  it("descarta la misma firma entre canales dentro de 10 minutos", async () => {
    expect(await saveDetectedDraft(input({ receptionKey: "a" }), T0)).not.toBeNull();
    expect(await saveDetectedDraft(input({ receptionKey: "b" }), T0 + 5 * MIN)).toBeNull();
    expect(await saveDetectedDraft(input({ receptionKey: "c" }), T0 + 11 * MIN)).not.toBeNull();
  });

  it("dos compras con igual monto y fecha pero distinta hora sí crean dos borradores", async () => {
    await saveDetectedDraft(input(), T0);
    const second = await saveDetectedDraft(input({ draft: draft({ civilTime: "10:40" }) }), T0 + 1);
    expect(second).not.toBeNull();
    expect(await listDetectedDrafts("u1", "s1", T0 + 2)).toHaveLength(2);
  });

  it("getDetectedDraft devuelve null tras consumeDetectedDraft", async () => {
    const saved = await saveDetectedDraft(input(), T0);
    expect((await getDetectedDraft(saved!.id, "u1", "s1", T0))?.id).toBe(saved!.id);
    expect(await getDetectedDraft(saved!.id, "u2", "s1", T0)).toBeNull();
    await consumeDetectedDraft(saved!.id);
    expect(await getDetectedDraft(saved!.id, "u1", "s1", T0)).toBeNull();
  });

  it("mantiene como máximo 20 borradores vigentes por uid", async () => {
    for (let i = 0; i < 22; i++) {
      await saveDetectedDraft(input({ draft: draft({ amountMinor: 100 + i }) }), T0 + i);
    }
    await saveDetectedDraft({ ...input(), uid: "u2" }, T0 + 30);
    const list = await listDetectedDrafts("u1", "s1", T0 + 40);
    expect(list).toHaveLength(20);
    expect(list[0].draft.amountMinor).toBe(121);
    expect(list[19].draft.amountMinor).toBe(102);
    expect(await listDetectedDrafts("u2", "s1", T0 + 40)).toHaveLength(1);
  });

  it("un valor corrupto en el almacenamiento se trata como lista vacía", async () => {
    mockStore.set(KEY, "{no es json");
    expect(await listDetectedDrafts("u1", "s1", T0)).toEqual([]);
    mockStore.set(KEY, JSON.stringify({ a: 1 }));
    expect(await listDetectedDrafts("u1", "s1", T0)).toEqual([]);
    expect(await saveDetectedDraft(input(), T0)).not.toBeNull();
    expect(await listDetectedDrafts("u1", "s1", T0)).toHaveLength(1);
  });

  it("clearDetectedDrafts({ exceptUid }) conserva solo los de ese uid", async () => {
    await saveDetectedDraft(input(), T0);
    await saveDetectedDraft({ ...input(), uid: "u2" }, T0);
    await clearDetectedDrafts({ exceptUid: "u2" });
    expect(await listDetectedDrafts("u1", "s1", T0)).toEqual([]);
    expect(await listDetectedDrafts("u2", "s1", T0)).toHaveLength(1);
    await clearDetectedDrafts({ exceptUid: undefined });
    expect(await listDetectedDrafts("u2", "s1", T0)).toEqual([]);
  });

  it("el JSON persistido no contiene receptionKey de más de 10 minutos ni campos fuera de DetectedDraft", async () => {
    await saveDetectedDraft(input({ receptionKey: "secret-hash" }), T0);
    expect(mockStore.get(KEY)).toContain("secret-hash");
    await saveDetectedDraft(input({ draft: draft({ civilTime: "12:00" }) }), T0 + 10 * MIN + 1);
    const raw = mockStore.get(KEY)!;
    expect(raw).not.toContain("secret-hash");
    const allowed = ["id", "uid", "spaceId", "draft", "createdAt", "expiresAt", "signature"];
    for (const e of JSON.parse(raw)) {
      expect(Object.keys(e).filter((k) => !allowed.includes(k) && k !== "receptionKey")).toEqual([]);
    }
  });

  it.each(["list", "get"])("%s borra del disco los borradores vencidos y conserva los vigentes", async (read) => {
    const expired = await saveDetectedDraft(input(), T0);
    const fresh = await saveDetectedDraft(input({ draft: draft({ civilTime: "12:00" }) }), T0 + H);
    const now = T0 + 72 * H + 1;
    if (read === "list") await listDetectedDrafts("u1", "s1", now);
    else await getDetectedDraft(expired!.id, "u1", "s1", now);
    expect(JSON.parse(mockStore.get(KEY)!).map((e: { id: string }) => e.id)).toEqual([fresh!.id]);
  });

  describe("receptionKey vencida", () => {
    const LATE = T0 + 10 * MIN + 1;
    const seed = async () => {
      await saveDetectedDraft(input({ receptionKey: "secret-hash" }), T0);
      expect(mockStore.get(KEY)).toContain("secret-hash");
    };

    it("consume elimina claves vencidas", async () => {
      await seed();
      jest.spyOn(Date, "now").mockReturnValue(LATE);
      await consumeDetectedDraft("nope");
      expect(mockStore.get(KEY)).not.toContain("secret-hash");
    });

    it("clear conservando el uid elimina claves vencidas", async () => {
      await seed();
      jest.spyOn(Date, "now").mockReturnValue(LATE);
      await clearDetectedDrafts({ exceptUid: "u1" });
      expect(mockStore.get(KEY)).not.toContain("secret-hash");
    });

    it("list elimina claves vencidas del JSON persistido", async () => {
      await seed();
      expect(await listDetectedDrafts("u1", "s1", LATE)).toHaveLength(1);
      expect(mockStore.get(KEY)).not.toContain("secret-hash");
    });

    it("get elimina claves vencidas del JSON persistido", async () => {
      await seed();
      const [d] = await listDetectedDrafts("u1", "s1", T0);
      expect(await getDetectedDraft(d.id, "u1", "s1", LATE)).not.toBeNull();
      expect(mockStore.get(KEY)).not.toContain("secret-hash");
    });
  });

  describe("errores de almacenamiento", () => {
    it("si la lectura falla, save/consume/clear propagan el error y no escriben", async () => {
      await saveDetectedDraft(input(), T0);
      const before = mockStore.get(KEY);
      jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));
      await expect(
        saveDetectedDraft(input({ draft: draft({ civilTime: "13:00" }) }), T0 + 1),
      ).rejects.toThrow("keystore");
      await expect(consumeDetectedDraft("x")).rejects.toThrow("keystore");
      await expect(clearDetectedDrafts({ exceptUid: "u1" })).rejects.toThrow("keystore");
      expect(mockStore.get(KEY)).toBe(before);
    });

    it("si la lectura falla, list devuelve [] y get devuelve null", async () => {
      const saved = await saveDetectedDraft(input(), T0);
      jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));
      expect(await listDetectedDrafts("u1", "s1", T0)).toEqual([]);
      expect(await getDetectedDraft(saved!.id, "u1", "s1", T0)).toBeNull();
    });

    it("tras un fallo de escritura la cadena sigue funcionando", async () => {
      jest.spyOn(SecureStore, "setItemAsync").mockRejectedValueOnce(new Error("write"));
      await expect(saveDetectedDraft(input(), T0)).rejects.toThrow("write");
      expect(await saveDetectedDraft(input(), T0 + 1)).not.toBeNull();
      expect(await listDetectedDrafts("u1", "s1", T0 + 2)).toHaveLength(1);
    });
  });

  it("dos guardados concurrentes con la misma firma crean un solo borrador", async () => {
    const [a, b] = await Promise.all([
      saveDetectedDraft(input({ receptionKey: "a" }), T0),
      saveDetectedDraft(input({ receptionKey: "b" }), T0 + 1),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await listDetectedDrafts("u1", "s1", T0 + 2)).toHaveLength(1);
  });

  it("firma nula si accountHint no trae sufijo y no hay hora ni comercio", () => {
    expect(
      crossChannelSignature({
        civilDate: "2026-12-19",
        amountMinor: 100,
        accountHint: { suffix: "", role: "source" },
      }),
    ).toBeNull();
  });
});
