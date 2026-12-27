import { CollectionReference, getDocsFromServer, Query, QueryDocumentSnapshot } from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import { z } from "zod";
import { classifyLoadError } from "../../utils";
import {
  confirmCommand,
  confirmWrite,
  convertDocuments,
  listFromServer,
  newDocument,
  onLateWrite,
  UnconfirmedWriteError,
  WriteAttempt,
} from "./documentAccess";

let mockNextId = 1;
jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  doc: jest.fn((_collection, id?: string) => ({ id: id ?? `auto-${mockNextId++}` })),
  getDocsFromServer: jest.fn(),
}));

const mockedGetDocsFromServer = getDocsFromServer as jest.Mock;
const schema = z.object({ name: z.string(), amountMinor: z.number().int() });
const convert = (snapshot: QueryDocumentSnapshot) => ({ id: snapshot.id, ...schema.parse(snapshot.data()) });
const snapshot = (id: string, data: object) =>
  ({ id, data: () => data, ref: { path: `spaces/s1/accounts/${id}` } }) as unknown as QueryDocumentSnapshot;
const source = {} as Query;
const accounts = {} as CollectionReference;

let logged: jest.SpyInstance;
beforeEach(() => {
  mockNextId = 1;
  mockedGetDocsFromServer.mockReset();
  logged = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  logged.mockRestore();
  jest.useRealTimers();
});

describe("listFromServer", () => {
  it("sin red falla con un error que la app reconoce como falta de conexión", async () => {
    mockedGetDocsFromServer.mockRejectedValue(new FirebaseError("unavailable", "offline"));
    const error = await listFromServer(source, convert).catch((reason: unknown) => reason);
    expect(classifyLoadError(error).offline).toBe(true);
  });

  it("salta el documento inválido y registra dónde está y por qué, sin su contenido", async () => {
    mockedGetDocsFromServer.mockResolvedValue({
      docs: [
        snapshot("a", { name: "Efectivo", amountMinor: 1 }),
        snapshot("rota", { name: "Cuenta secreta", amountMinor: "98765" }),
        snapshot("b", { name: "Nequi", amountMinor: 2 }),
      ],
    });
    await expect(listFromServer(source, convert)).resolves.toEqual([
      { id: "a", name: "Efectivo", amountMinor: 1 },
      { id: "b", name: "Nequi", amountMinor: 2 },
    ]);
    expect(logged).toHaveBeenCalledTimes(1);
    const line = logged.mock.calls[0].join(" ");
    expect(line).toContain("spaces/s1/accounts/rota");
    expect(line).toContain("amountMinor");
    expect(line).not.toMatch(/Cuenta secreta|98765/);
  });

  it("registra también el motivo de un error que no es de Zod", () => {
    const docs = [snapshot("sin-fecha", {})];
    expect(convertDocuments(docs, () => { throw new Error("falta la fecha"); })).toEqual([]);
    expect(logged.mock.calls[0].join(" ")).toContain("falta la fecha");
  });
});

describe("newDocument", () => {
  it("repite el id y la fecha de creación dentro del mismo intento", () => {
    const attempt: WriteAttempt = {};
    const first = newDocument(accounts, attempt);
    const second = newDocument(accounts, attempt);
    expect(first.ref.id).toBe("auto-1");
    expect(second.ref.id).toBe("auto-1");
    // Las reglas no dejan cambiar `createdAt`: con otra fecha, el reintento se rechazaría.
    expect(second.createdAt).toBe(first.createdAt);
  });

  it("sin intento, cada documento es distinto", () => {
    expect(newDocument(accounts).ref.id).not.toBe(newDocument(accounts).ref.id);
  });
});

describe("confirmCommand", () => {
  const failed = (code: string) => Promise.reject(Object.assign(new Error("internal"), { code }));

  it.each(["functions/internal", "functions/unavailable", "functions/deadline-exceeded"])(
    "%s no dice si el servidor lo guardó: queda sin confirmar y se relee ya", async (code) => {
      const error = await confirmCommand(failed(code)).catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(UnconfirmedWriteError);
      expect((error as Error).message).toContain("Mira si quedó hecho");
      const refresh = jest.fn();
      onLateWrite(error, refresh);
      await Promise.resolve();
      expect(refresh).toHaveBeenCalledTimes(1);
    });

  it("conserva la respuesta y el rechazo explicado del servidor", async () => {
    await expect(confirmCommand(Promise.resolve("ok"))).resolves.toBe("ok");
    await expect(confirmCommand(failed("functions/failed-precondition"))).rejects.toMatchObject({ code: "functions/failed-precondition" });
  });
});

describe("confirmWrite", () => {
  it("devuelve el resultado y no deja un temporizador vivo", async () => {
    jest.useFakeTimers();
    await expect(confirmWrite(Promise.resolve("ok"))).resolves.toBe("ok");
    expect(jest.getTimerCount()).toBe(0);
  });

  it("conserva el rechazo del servidor", async () => {
    const denied = new FirebaseError("permission-denied", "denegado");
    await expect(confirmWrite(Promise.reject(denied))).rejects.toBe(denied);
  });

  it("a los 15 s avisa sin afirmar que no se guardó, y luego informa de la llegada tardía", async () => {
    jest.useFakeTimers();
    let arrive!: () => void;
    const result = confirmWrite(new Promise<void>((resolve) => { arrive = resolve; })).catch((reason: unknown) => reason);
    let finished = false;
    void result.then(() => { finished = true; });
    await jest.advanceTimersByTimeAsync(14_999);
    expect(finished).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    const error = await result;
    expect(error).toBeInstanceOf(UnconfirmedWriteError);
    expect((error as Error).message).toBe(
      "No pudimos confirmar el cambio. Puede que se guarde solo cuando vuelva la conexión. Si lo intentas de nuevo desde aquí, no se duplicará."
    );

    const refresh = jest.fn();
    onLateWrite(error, refresh);
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).not.toHaveBeenCalled();
    arrive();
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("un rechazo tardío también actualiza la pantalla, sin quedar sin atender", async () => {
    jest.useFakeTimers();
    let deny!: (reason: Error) => void;
    const result = confirmWrite(new Promise<void>((_resolve, reject) => { deny = reject; })).catch((reason: unknown) => reason);
    await jest.advanceTimersByTimeAsync(15_000);
    const refresh = jest.fn();
    onLateWrite(await result, refresh);
    deny(new Error("denegado"));
    await jest.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("onLateWrite ignora cualquier otro error", async () => {
    const refresh = jest.fn();
    onLateWrite(new Error("otro"), refresh);
    await Promise.resolve();
    expect(refresh).not.toHaveBeenCalled();
  });
});
