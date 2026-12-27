import * as SecureStore from "expo-secure-store";

import type { BankAlertDraft } from "../parseBankAlert";
import {
  clearDetectedDrafts,
  consumeDetectedDraft,
  deleteDetectedDraft,
  getDetectedDraft,
  listDetectedDrafts,
  readDetectedDrafts,
  readPendingDraftIds,
  saveDetectedDraft,
} from "./draftStore";
import { isSameMovement } from "./signature";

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

describe("deleteDetectedDraft", () => {
  it("quita solo ese borrador y no deja lápida: la misma compra por otro canal vuelve a entrar", async () => {
    const kept = await saveDetectedDraft(input({ draft: draft({ amountMinor: 9_000 }) }));
    const saved = await saveDetectedDraft(input({ receptionKey: "r1", sourceKey: "nu" }));
    await deleteDetectedDraft(saved!.id);
    expect(await listDetectedDrafts("u1", "s1")).toEqual([kept]);
    expect(await saveDetectedDraft(input({ receptionKey: "r2", sourceKey: "sms" }))).not.toBeNull();
  });
});

describe("readPendingDraftIds", () => {
  it("filtra vencidos, resueltos y ajenos sin escribir en el almacén", async () => {
    const pending = await saveDetectedDraft(input({ spaceId: "s2" }), T0);
    const entry = (id: string, over: object) => ({ ...pending, id, ...over });
    mockStore.set(KEY, JSON.stringify([
      pending,
      entry("vencido", { expiresAt: T0 - 1 }),
      entry("resuelto", { settled: true }),
      entry("ajeno", { uid: "u2" }),
    ]));
    const write = jest.spyOn(SecureStore, "setItemAsync");
    const erase = jest.spyOn(SecureStore, "deleteItemAsync");
    expect(await readPendingDraftIds("u1", T0)).toEqual([pending!.id]);
    expect(write).not.toHaveBeenCalled();
    expect(erase).not.toHaveBeenCalled();
  });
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
    const allowed = ["id", "uid", "spaceId", "draft", "createdAt", "expiresAt"];
    for (const e of JSON.parse(raw)) {
      expect(Object.keys(e).filter((k) => !allowed.includes(k) && k !== "receptionKeys")).toEqual([]);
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

    it("si la lectura falla, readDetectedDrafts propaga el error en vez de decir que no hay", async () => {
      const spy = jest.spyOn(SecureStore, "getItemAsync").mockRejectedValue(new Error("keystore"));
      await expect(readDetectedDrafts("u1", "s1", T0)).rejects.toThrow("keystore");
      spy.mockRestore();
      expect(await readDetectedDrafts("u1", "s1", T0)).toEqual(await listDetectedDrafts("u1", "s1", T0));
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

  it("dos guardados concurrentes del mismo movimiento por orígenes distintos crean un solo borrador", async () => {
    const [a, b] = await Promise.all([
      saveDetectedDraft(input({ receptionKey: "a", sourceKey: "sms" }), T0),
      saveDetectedDraft(input({ receptionKey: "b", sourceKey: "push" }), T0 + 1),
    ]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await listDetectedDrafts("u1", "s1", T0 + 2)).toHaveLength(1);
  });

  describe("deduplicación por origen", () => {
    const from = (sourceKey: string | undefined, receptionKey?: string, over: Partial<BankAlertDraft> = {}) =>
      input({ sourceKey, receptionKey, draft: draft(over) });
    const count = async (now = T0 + 5 * MIN) => (await listDetectedDrafts("u1", "s1", now)).length;

    it("el mismo movimiento por SMS y push deja un solo borrador", async () => {
      const sms = { amountMinor: 4000, civilDate: "2026-12-21", civilTime: "10:15", merchant: "Éxito",
        accountHint: { suffix: "1234", role: "source" as const } };
      const push = { amountMinor: 4000, civilDate: "2026-12-21", civilTime: "10:16" };
      expect(await saveDetectedDraft(input({ sourceKey: "sms", receptionKey: "a", draft: sms }), T0)).not.toBeNull();
      expect(await saveDetectedDraft(input({ sourceKey: "push", receptionKey: "b", draft: push }), T0 + MIN)).toBeNull();
      expect(await count()).toBe(1);
    });

    it("dos operaciones iguales del mismo origen dan dos borradores", async () => {
      await saveDetectedDraft(from("push", "a"), T0);
      expect(await saveDetectedDraft(from("push", "b"), T0 + MIN)).not.toBeNull();
      expect(await count()).toBe(2);
    });

    it.each([["sms", undefined], [undefined, "push"], [undefined, undefined]])(
      "sin origen en alguno (%s, %s) nunca descarta por parecido", async (first, second) => {
        await saveDetectedDraft(from(first, "a"), T0);
        expect(await saveDetectedDraft(from(second, "b"), T0 + MIN)).not.toBeNull();
      });

    it("tres orígenes del mismo movimiento dejan un solo borrador", async () => {
      await saveDetectedDraft(from("sms", "s1"), T0);
      expect(await saveDetectedDraft(from("push-a", "a1"), T0 + 1)).toBeNull();
      expect(await saveDetectedDraft(from("push-b", "b1"), T0 + 2)).toBeNull();
      expect(await count()).toBe(1);
    });

    it("dos SMS y luego sus dos push dejan dos borradores", async () => {
      await saveDetectedDraft(from("sms", "s1"), T0);
      expect(await saveDetectedDraft(from("sms", "s2"), T0 + 1)).not.toBeNull();
      expect(await saveDetectedDraft(from("push", "p1"), T0 + 2)).toBeNull();
      expect(await saveDetectedDraft(from("push", "p2"), T0 + 3)).toBeNull();
      expect(await saveDetectedDraft(from("push", "p3"), T0 + 4)).not.toBeNull();
    });

    it("une con el borrador de hora más cercana, no con el primero", async () => {
      await saveDetectedDraft(from("sms", "s1", { civilTime: "10:15" }), T0);
      await saveDetectedDraft(from("sms", "s2", { civilTime: "10:16" }), T0 + 1);
      expect(await saveDetectedDraft(from("push", "p1", { civilTime: "10:16" }), T0 + 2)).toBeNull();
      expect(await saveDetectedDraft(from("push", "p2", { civilTime: "10:14" }), T0 + 3)).toBeNull();
      expect(await count()).toBe(2);
    });

    it("prefiere una hora coincidente a un borrador sin hora", async () => {
      await saveDetectedDraft(from("sms", "s1", { civilTime: undefined }), T0);
      await saveDetectedDraft(from("sms", "s2"), T0 + 1);
      await saveDetectedDraft(from("push", "p1"), T0 + 2);
      const list = await listDetectedDrafts("u1", "s1", T0 + 3);
      expect(list.map((e) => e.draft.civilTime)).toEqual(["10:15", undefined]);
    });

    it.each<[string, Partial<BankAlertDraft>]>([
      ["comercio", { merchant: "Tienda" }],
      ["sufijo", { merchant: undefined, accountHint: { suffix: "1234", role: "source" } }],
    ])("con igual hora une con el que comparte %s", async (_name, shared) => {
      await saveDetectedDraft(from("sms", "s1", { merchant: undefined }), T0);
      await saveDetectedDraft(from("sms", "s2", shared), T0 + 1);
      expect(await saveDetectedDraft(from("push", "p1", shared), T0 + 2)).toBeNull();
      const [, first] = await listDetectedDrafts("u1", "s1", T0 + 3);
      // The first draft was not the one matched, so nothing was filled in.
      expect(first.draft).toEqual({ civilDate: "2026-12-19", civilTime: "10:15", amountMinor: 1_500_000 });
    });

    it("al unir completa solo los campos ausentes", async () => {
      await saveDetectedDraft(from("sms", "s1", { merchant: undefined }), T0);
      const accountHint = { suffix: "1234", role: "source" as const };
      await saveDetectedDraft(from("push", "p1", { civilTime: "10:16", merchant: "Éxito", accountHint }), T0 + 1);
      const [first] = await listDetectedDrafts("u1", "s1", T0 + 2);
      expect(first.draft).toEqual(draft({ merchant: "Éxito", accountHint }));

      await saveDetectedDraft(
        from("push-b", "b1", { merchant: "EXITO", accountHint: { suffix: "9999", role: "destination" } }), T0 + 3);
      const [again] = await listDetectedDrafts("u1", "s1", T0 + 4);
      expect(again.draft).toEqual(first.draft);
    });

    it("al unir completa la hora ausente", async () => {
      await saveDetectedDraft(from("sms", "s1", { civilTime: undefined }), T0);
      expect(await saveDetectedDraft(from("push", "p1"), T0 + 1)).toBeNull();
      const [only] = await listDetectedDrafts("u1", "s1", T0 + 2);
      expect(only.draft.civilTime).toBe("10:15");
    });

    it("una tercera alerta que contradice lo completado no se absorbe", async () => {
      await saveDetectedDraft(from("sms", "s1", { merchant: undefined }), T0);
      await saveDetectedDraft(from("push-a", "a1", { merchant: "Éxito" }), T0 + 1);
      expect(await saveDetectedDraft(from("push-b", "b1", { merchant: "Otra" }), T0 + 2)).not.toBeNull();
    });

    it("fuera de la ventana de 10 minutos no descarta por parecido", async () => {
      await saveDetectedDraft(from("sms", "a"), T0);
      expect(await saveDetectedDraft(from("push", "b"), T0 + 10 * MIN + 1)).not.toBeNull();
    });

    it("no compara movimientos de otro uid", async () => {
      await saveDetectedDraft(from("sms", "a"), T0);
      expect(await saveDetectedDraft({ ...from("push", "a"), uid: "u2" }, T0)).not.toBeNull();
    });

    it("una compra repetida no se pierde aunque la primera ya se haya emparejado con otro origen", async () => {
      await saveDetectedDraft(from("sms", "s1"), T0);
      expect(await saveDetectedDraft(from("push", "p1"), T0 + 1)).toBeNull();
      expect(await saveDetectedDraft(from("push", "p2"), T0 + 2)).not.toBeNull();
      expect(await saveDetectedDraft(from("sms", "s2"), T0 + 3)).toBeNull();
      expect(await count()).toBe(2);
    });

    it("la reentrega de una alerta ya emparejada se descarta", async () => {
      await saveDetectedDraft(from("sms", "s1"), T0);
      await saveDetectedDraft(from("push", "p1"), T0 + 1);
      expect(await saveDetectedDraft(from("push", "p1"), T0 + 2)).toBeNull();
      expect(await count()).toBe(1);
    });

    it.each(["list", "get", "consume", "clear"])("%s elimina las claves de origen vencidas", async (op) => {
      await saveDetectedDraft(from("sms-hash", "a-hash"), T0);
      await saveDetectedDraft(from("push-hash", "b-hash"), T0 + 5 * MIN);
      expect(mockStore.get(KEY)).toContain("push-hash");
      const late = T0 + 10 * MIN + 1;
      jest.spyOn(Date, "now").mockReturnValue(late);
      if (op === "list") await listDetectedDrafts("u1", "s1", late);
      else if (op === "get") await getDetectedDraft("nope", "u1", "s1", late);
      else if (op === "consume") await consumeDetectedDraft("nope");
      else await clearDetectedDrafts({ exceptUid: "u1" });
      expect(mockStore.get(KEY)).not.toContain("-hash");
      expect(await count(late)).toBe(1);
    });

    it("no expone las claves a quien guarda, lista o abre", async () => {
      const fields = ["createdAt", "draft", "expiresAt", "id", "spaceId", "uid"];
      const saved = await saveDetectedDraft(from("sms", "a"), T0);
      const [listed] = await listDetectedDrafts("u1", "s1", T0);
      const opened = await getDetectedDraft(saved!.id, "u1", "s1", T0);
      for (const d of [saved, listed, opened]) expect(Object.keys(d!).sort()).toEqual(fields);
    });
  });

  describe("lápidas", () => {
    const at = (now: number) => jest.spyOn(Date, "now").mockReturnValue(now);
    const settle = async (over: Record<string, unknown> = {}) => {
      const saved = await saveDetectedDraft(input({ sourceKey: "sms-hash", receptionKey: "a-hash", ...over }), T0);
      at(T0 + MIN);
      await consumeDetectedDraft(saved!.id);
      return saved!;
    };
    const push = input({ sourceKey: "push-hash", receptionKey: "b-hash" });

    it("un movimiento consumido no reaparece por otro origen a los 5 min y sí a los 11", async () => {
      await settle();
      expect(await saveDetectedDraft(push, T0 + 5 * MIN)).toBeNull();
      expect(await saveDetectedDraft(push, T0 + 11 * MIN)).not.toBeNull();
    });

    it("un movimiento consumido no reaparece por reentrega", async () => {
      await settle();
      expect(await saveDetectedDraft(input({ sourceKey: "sms-hash", receptionKey: "a-hash" }), T0 + 5 * MIN)).toBeNull();
    });

    it("una compra repetida del mismo origen sí aparece tras consumir la primera", async () => {
      await settle();
      expect(await saveDetectedDraft(input({ sourceKey: "sms-hash", receptionKey: "c" }), T0 + 5 * MIN)).not.toBeNull();
    });

    it("una lápida ya emparejada no absorbe una compra nueva del segundo origen", async () => {
      await settle();
      expect(await saveDetectedDraft(push, T0 + 2 * MIN)).toBeNull();
      expect(await saveDetectedDraft({ ...push, receptionKey: "p2" }, T0 + 3 * MIN)).not.toBeNull();
      expect(await saveDetectedDraft(input({ sourceKey: "sms-hash", receptionKey: "s2" }), T0 + 4 * MIN)).toBeNull();
      expect(await listDetectedDrafts("u1", "s1", T0 + 5 * MIN)).toHaveLength(1);
    });

    it("la lápida también se completa y rechaza una tercera alerta contradictoria", async () => {
      await settle({ draft: draft({ merchant: undefined }) });
      expect(await saveDetectedDraft(push, T0 + 2 * MIN)).toBeNull();
      const other = input({ sourceKey: "third", receptionKey: "t", draft: draft({ merchant: "Otra" }) });
      expect(await saveDetectedDraft(other, T0 + 3 * MIN)).not.toBeNull();
    });

    it("no se lista ni se abre", async () => {
      const { id } = await settle();
      expect(await listDetectedDrafts("u1", "s1", T0 + 2 * MIN)).toEqual([]);
      expect(await getDetectedDraft(id, "u1", "s1", T0 + 2 * MIN)).toBeNull();
    });

    it("no ocupa cupo en el tope de 20", async () => {
      await settle();
      for (let i = 0; i < 20; i++) {
        await saveDetectedDraft(input({ draft: draft({ amountMinor: 100 + i }) }), T0 + 2 * MIN + i);
      }
      expect(await listDetectedDrafts("u1", "s1", T0 + 3 * MIN)).toHaveLength(20);
      expect(await saveDetectedDraft(push, T0 + 4 * MIN)).toBeNull();
    });

    it.each(["list", "get", "save"])("%s la borra del disco tras 10 minutos", async (op) => {
      const { id } = await settle();
      expect(mockStore.get(KEY)).toContain(id);
      const late = T0 + 10 * MIN + 1;
      if (op === "list") await listDetectedDrafts("u1", "s1", late);
      else if (op === "get") await getDetectedDraft(id, "u1", "s1", late);
      else await saveDetectedDraft(input({ draft: draft({ amountMinor: 7 }) }), late);
      const raw = mockStore.get(KEY) ?? "";
      expect(raw).not.toContain(id);
      expect(raw).not.toContain("-hash");
    });

    it("consumir pasada la ventana elimina el borrador sin dejar lápida", async () => {
      const saved = await saveDetectedDraft(input({ sourceKey: "sms-hash" }), T0);
      at(T0 + 10 * MIN + 1);
      await consumeDetectedDraft(saved!.id);
      expect(mockStore.has(KEY)).toBe(false);
    });

    it("clearDetectedDrafts la borra", async () => {
      await settle();
      await clearDetectedDrafts({ exceptUid: "u2" });
      expect(mockStore.has(KEY)).toBe(false);
    });
  });

  it("las entradas v1 con signature siguen siendo legibles y conservan su receptionKey", async () => {
    mockStore.set(KEY, JSON.stringify([{
      id: "v1", uid: "u1", spaceId: "s1", draft: draft(), createdAt: T0, expiresAt: T0 + 72 * H,
      signature: "old|signature", receptionKey: "k",
    }]));
    const [listed] = await listDetectedDrafts("u1", "s1", T0);
    expect(listed).toEqual({
      id: "v1", uid: "u1", spaceId: "s1", draft: draft(), createdAt: T0, expiresAt: T0 + 72 * H,
    });
    expect(await saveDetectedDraft(input({ receptionKey: "k" }), T0 + 1)).toBeNull();
    expect(await saveDetectedDraft(input({ receptionKey: "z", sourceKey: "push" }), T0 + 2)).not.toBeNull();
    expect(mockStore.get(KEY)).not.toContain("old|signature");
  });

  describe("isSameMovement", () => {
    const suffix = (value: string) => ({ accountHint: { suffix: value, role: "source" as const } });
    const target = (value: string) => ({ accountHint: { suffix: value, role: "destination" as const } });
    const none = { merchant: undefined, civilTime: undefined };
    it.each<[string, Partial<BankAlertDraft>, Partial<BankAlertDraft>, boolean]>([
      ["1 minuto de diferencia", {}, { civilTime: "10:16" }, true],
      ["2 minutos de diferencia", {}, { civilTime: "10:17" }, false],
      ["23:59 y 00:00 del día siguiente", { civilTime: "23:59" }, { civilDate: "2026-12-20", civilTime: "00:00" }, true],
      ["23:59 y 00:00 del mismo día", { civilTime: "23:59" }, { civilTime: "00:00" }, false],
      ["fin de año", { civilDate: "2026-12-31", civilTime: "23:59" }, { civilDate: "2027-01-01", civilTime: "00:00" }, true],
      ["misma hora de otro día", {}, { civilDate: "2026-12-20" }, false],
      ["montos distintos", {}, { amountMinor: 2 }, false],
      ["monto ausente en ambos", { amountMinor: undefined }, { amountMinor: undefined }, false],
      ["comercios distintos", {}, { merchant: "Otra" }, false],
      ["comercio solo en uno", {}, { merchant: undefined }, true],
      ["comercio con tildes, mayúsculas y espacios", { merchant: "Éxito  Norte" }, { merchant: " EXITO norte" }, true],
      ["sufijos distintos", suffix("1234"), suffix("9999"), false],
      ["sufijo vacío equivale a ausente", suffix("1234"), suffix(""), true],
      ["sin hora, mismo comercio", {}, { civilTime: undefined }, true],
      ["sin hora, mismo sufijo", { ...none, ...suffix("1234") }, { ...none, ...suffix("1234") }, true],
      ["sin hora, mismo comercio y sufijo distinto", { civilTime: undefined, ...suffix("1234") }, suffix("9999"), false],
      ["roles distintos, sufijos distintos", suffix("1234"), target("9999"), true],
      ["roles distintos, mismo sufijo", suffix("1234"), target("1234"), false],
      ["sin hora, roles y sufijos distintos", { ...none, ...suffix("1234") }, { ...none, ...target("9999") }, false],
      ["sin hora, roles y sufijos distintos, mismo comercio", { civilTime: undefined, ...suffix("1234") }, target("9999"), true],
      ["sin hora, roles distintos y mismo sufijo", { civilTime: undefined, ...suffix("1234") }, target("1234"), false],
      ["sin hora, mismo rol y sufijos distintos", { ...none, ...suffix("1234") }, { ...none, ...suffix("9999") }, false],
      ["mismo rol y sufijo", suffix("1234"), suffix("1234"), true],
      ["sin hora, otra fecha", {}, { civilTime: undefined, civilDate: "2026-12-20" }, false],
      ["sin hora ni datos comunes", none, none, false],
      ["sin hora, comercio solo en uno", {}, none, false],
    ])("%s", (_name, a, b, expected) => {
      expect(isSameMovement(draft(a), draft(b))).toBe(expected);
      expect(isSameMovement(draft(b), draft(a))).toBe(expected);
    });
  });
});
