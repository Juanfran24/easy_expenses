import {
  addDoc, collection, deleteField, doc, getDoc, getDocsFromServer, query, runTransaction, updateDoc, where,
} from "firebase/firestore";
import type { Bill } from "../../../models/Bill";
import {
  createBillOccurrence,
  createMissingBillOccurrences,
  getBillOccurrence,
  listBillOccurrences,
  removeScheduledBillOccurrences,
  skipBillOccurrence,
  stopRepeatingBill,
  updateBillOccurrence,
} from "./billOccurrencesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn((_database, ...path: string[]) => ({ path: path.slice(2).join("/"), id: path[path.length - 1] })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  where: jest.fn(),
  addDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocsFromServer: jest.fn(),
  runTransaction: jest.fn(),
  updateDoc: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocsFromServer as jest.Mock;
const mockedUpdateDoc = updateDoc as jest.Mock;
const mockedWhere = where as jest.Mock;

beforeEach(() => {
  (collection as jest.Mock).mockClear();
  (doc as jest.Mock).mockClear();
  (query as jest.Mock).mockClear();
  mockedWhere.mockClear();
  mockedAddDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
  mockedUpdateDoc.mockReset();
});

describe("listBillOccurrences", () => {
  it("mapea los documentos a BillOccurrence[] sin filtrar por billId", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "occ-1",
          data: () => ({
            billId: "bill-1",
            dueAt: now,
            amountMinor: 50_000,
            status: "scheduled",
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          }),
        },
      ],
    });

    const occurrences = await listBillOccurrences("space-1");

    expect(occurrences).toHaveLength(1);
    expect(mockedWhere).not.toHaveBeenCalled();
  });

  it("filtra por billId cuando se provee", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listBillOccurrences("space-1", "bill-1");

    expect(mockedWhere).toHaveBeenCalledWith("billId", "==", "bill-1");
  });
});

describe("getBillOccurrence", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getBillOccurrence("space-1", "occ-missing")).rejects.toThrow(
      "Ocurrencia no encontrada: occ-missing"
    );
  });
});

describe("createBillOccurrence", () => {
  it("rechaza un amountMinor no seguro antes de escribir", async () => {
    await expect(
      createBillOccurrence("space-1", { billId: "bill-1", dueAt: new Date(), amountMinor: 0 })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("crea la ocurrencia siempre como 'scheduled'", async () => {
    mockedAddDoc.mockResolvedValue({ id: "occ-new" });

    const occurrence = await createBillOccurrence("space-1", {
      billId: "bill-1",
      dueAt: new Date("2026-09-01"),
      amountMinor: 50_000,
    });

    expect(occurrence.id).toBe("occ-new");
    expect(occurrence.status).toBe("scheduled");
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ billId: "bill-1", status: "scheduled", schemaVersion: 2 });
  });
});

describe("updateBillOccurrence", () => {
  const existingOccurrence = (overrides: Record<string, unknown> = {}) => ({
    id: "occ-1",
    data: () => ({
      billId: "bill-1",
      dueAt: new Date("2026-09-01"),
      amountMinor: 50_000,
      status: "scheduled",
      createdAt: new Date("2026-08-01"),
      updatedAt: new Date("2026-08-01"),
      schemaVersion: 2,
      ...overrides,
    }),
  });

  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      updateBillOccurrence("space-1", "occ-missing", { status: "paid" })
    ).rejects.toThrow("Ocurrencia no encontrada: occ-missing");
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("permite scheduled -> paid con transacción vinculada nueva", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingOccurrence() });

    const result = await updateBillOccurrence("space-1", "occ-1", {
      status: "paid",
      paidAt: new Date("2026-08-20"),
      paidFromAccountId: "acc-1",
      linkedTransactionId: "tx-1",
    });

    expect(result.id).toBe("occ-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ status: "paid", linkedTransactionId: "tx-1" });
  });

  it("rechaza volver a vincular una ocurrencia que ya tiene transacción vinculada", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({ status: "paid", linkedTransactionId: "tx-1" }),
    });

    await expect(
      updateBillOccurrence("space-1", "occ-1", { linkedTransactionId: "tx-2" })
    ).rejects.toThrow(/ya tiene una transacción vinculada/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("rechaza saltar de scheduled a skipped y luego a paid (skipped es terminal)", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({ status: "skipped" }),
    });

    await expect(
      updateBillOccurrence("space-1", "occ-1", { status: "paid" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
    expect(mockedUpdateDoc).not.toHaveBeenCalled();
  });

  it("deshacer un pago (paid -> scheduled) suelta paidAt/paidFromAccountId/linkedTransactionId con deleteField", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({
        status: "paid",
        paidAt: new Date("2026-08-20"),
        paidFromAccountId: "acc-1",
        linkedTransactionId: "tx-1",
      }),
    });

    const result = await updateBillOccurrence("space-1", "occ-1", {
      status: "scheduled",
      paidAt: null,
      paidFromAccountId: null,
      linkedTransactionId: null,
    });

    expect(result.id).toBe("occ-1");
    const payload = mockedUpdateDoc.mock.calls[0][1];
    expect(payload.status).toBe("scheduled");
    expect(payload.paidAt).toBe("__deleteField__");
    expect(payload.paidFromAccountId).toBe("__deleteField__");
    expect(payload.linkedTransactionId).toBe("__deleteField__");
    expect(deleteField).toHaveBeenCalled();
  });
});

describe("mover una cuota de una serie", () => {
  const day = (date: string) => new Date(`${date}T15:00:00Z`);
  const series = {
    timezone: "America/Bogota",
    recurrence: { frequency: "monthly" as const, interval: 1, dayOfMonth: 5, startsAt: day("2099-01-05"), endsAt: null, count: null },
  };
  it.each([
    ["recuerda la fecha que le dio la serie", { dueAt: day("2099-02-05") }, "2099-02-08", "2099-02-05"],
    ["la recuerda aunque se mueva otra vez", { dueAt: day("2099-02-08"), cycleDueAt: day("2099-02-05") }, "2099-02-11", "2099-02-05"],
    ["sin moverla no guarda nada", { dueAt: day("2099-02-05") }, "2099-02-05", undefined],
  ])("%s", async (_case, stored, dueAt, cycle) => {
    mockedGetDoc.mockResolvedValue({ id: "occ-1", exists: () => true, data: () => ({
      billId: "bill-1", amountMinor: 1, status: "scheduled", createdAt: day("2099-01-01"), updatedAt: day("2099-01-01"), schemaVersion: 2, ...stored,
    }) });

    await updateBillOccurrence("space-1", "occ-1", { dueAt: day(dueAt), series });

    expect(mockedUpdateDoc.mock.calls[0][1]).toEqual({
      dueAt: day(dueAt), updatedAt: expect.any(Date), ...(cycle && { cycleDueAt: day(cycle) }),
    });
  });
});

describe("escrituras en una sola operación", () => {
  const OLD = new Date("2020-01-10T15:00:00Z");
  const FUTURE = new Date("2099-01-10T15:00:00Z");
  const LATER = new Date("2099-02-10T15:00:00Z");
  const recurrence = { frequency: "monthly", interval: 1, dayOfMonth: 10, startsAt: OLD, endsAt: null, count: null };
  const bill = (overrides: Record<string, unknown> = {}) => ({
    name: "Gimnasio", defaultAmountMinor: 90_000, currency: "COP", categoryId: "cat-1", recurrence,
    reminderOffsetsDays: [1], timezone: "America/Bogota", active: true, createdBy: "u1",
    createdAt: OLD, updatedAt: OLD, schemaVersion: 2, ...overrides,
  });
  const cuota = (overrides: Record<string, unknown> = {}) => ({
    billId: "bill-1", dueAt: FUTURE, amountMinor: 90_000, status: "scheduled",
    createdAt: OLD, updatedAt: OLD, schemaVersion: 2, ...overrides,
  });
  const snapshot = (id: string, data?: Record<string, unknown>) => ({ id, exists: () => !!data, data: () => data });

  // Escrituras confirmadas; quedan vacías si la función de la transacción lanza.
  let writes: Record<string, Record<string, unknown>>;
  const withDocuments = (documents: Record<string, Record<string, unknown>>) => {
    writes = {};
    (getDocsFromServer as jest.Mock).mockResolvedValue({
      docs: Object.entries(documents)
        .filter(([path]) => path.startsWith("billOccurrences/"))
        .map(([path, data]) => snapshot(path.split("/")[1], data)),
    });
    (runTransaction as jest.Mock).mockImplementation(async (_database, work) => {
      const pending: typeof writes = {};
      const write = ({ path }: { path: string }, data: Record<string, unknown>) => { pending[path] = data; };
      const result = await work({
        get: async ({ path, id }: { path: string; id: string }) => snapshot(id, documents[path]),
        set: write,
        update: write,
        delete: (ref: { path: string }) => write(ref, { deleted: true }),
      });
      writes = pending;
      return result;
    });
  };
  const skipped = { status: "skipped", updatedAt: expect.any(Date) };

  const deleted = { deleted: true };
  const ids = (occurrences: { id: string }[]) => occurrences.map(({ id }) => id);

  describe("removeScheduledBillOccurrences", () => {
    it("borra solo lo que sigue pendiente y dice qué borró", async () => {
      withDocuments({
        "billOccurrences/pendiente": cuota(),
        "billOccurrences/pagada": cuota({ status: "paid" }),
        "billOccurrences/omitida": cuota({ status: "skipped" }),
      });

      const removed = await removeScheduledBillOccurrences("space-1", ["pendiente", "pagada", "omitida", "ya-no-está"]);

      expect(ids(removed)).toEqual(["pendiente"]);
      expect(writes).toEqual({ "billOccurrences/pendiente": deleted });
    });
  });

  describe("skipBillOccurrence", () => {
    it("omite la cuota y la devuelve para cancelar sus avisos", async () => {
      withDocuments({ "billOccurrences/occ-1": cuota({ notificationIds: ["aviso-1", "aviso-2"] }) });

      await expect(skipBillOccurrence("space-1", "occ-1")).resolves
        .toEqual([expect.objectContaining({ id: "occ-1", notificationIds: ["aviso-1", "aviso-2"] })]);
      expect(writes).toEqual({ "billOccurrences/occ-1": skipped });
    });

    it("no toca una cuota pagada ni una que no existe", async () => {
      withDocuments({ "billOccurrences/occ-1": cuota({ status: "paid" }) });

      await expect(skipBillOccurrence("space-1", "occ-1")).rejects.toThrow(/No se puede cambiar el estado/);
      await expect(skipBillOccurrence("space-1", "occ-2")).rejects.toThrow("Ocurrencia no encontrada: occ-2");
      expect(writes).toEqual({});
    });
  });

  describe("stopRepeatingBill", () => {
    const documents = {
      "bills/bill-1": bill(),
      "billOccurrences/pagada": cuota({ dueAt: OLD, status: "paid", notificationIds: ["aviso-pagada"] }),
      "billOccurrences/omitida": cuota({ status: "skipped" }),
      "billOccurrences/vencida": cuota({ dueAt: OLD, notificationIds: ["aviso-vencida"] }),
      "billOccurrences/hoy": cuota({ dueAt: new Date() }),
      "billOccurrences/futura-1": cuota({ notificationIds: ["aviso-futura"] }),
      "billOccurrences/futura-2": cuota({ dueAt: LATER }),
    };
    const stopped = { recurrence: null, updatedAt: expect.any(Date) };

    it("quita la repetición y borra lo posterior a hoy, sin tocar lo pagado, lo omitido ni lo que vence hoy o antes", async () => {
      withDocuments(documents);

      expect(ids(await stopRepeatingBill("space-1", "bill-1", "keep"))).toEqual(["futura-1", "futura-2"]);
      expect(mockedWhere).toHaveBeenCalledWith("billId", "==", "bill-1");
      expect(writes).toEqual({
        "bills/bill-1": stopped, "billOccurrences/futura-1": deleted, "billOccurrences/futura-2": deleted,
      });
    });

    it("omite lo que vence hoy o antes cuando la persona lo elige", async () => {
      withDocuments(documents);

      expect(ids(await stopRepeatingBill("space-1", "bill-1", "skip"))).toEqual(["vencida", "hoy", "futura-1", "futura-2"]);
      expect(writes).toEqual({
        "bills/bill-1": stopped, "billOccurrences/vencida": skipped, "billOccurrences/hoy": skipped,
        "billOccurrences/futura-1": deleted, "billOccurrences/futura-2": deleted,
      });
    });

    it.each([
      ["alsoNext", "futura-1", ["futura-2"]],
      ["onlyFuture", "futura-1", []],
      ["onlyFuture", "vencida", ["futura-2"]],
    ] as const)("desde el formulario (%s, editando %s) conserva la cuota editada", async (scope, occurrenceId, removed) => {
      withDocuments(documents);

      await stopRepeatingBill("space-1", "bill-1", "keep", { occurrenceId, scope });
      expect(writes).toEqual({
        "bills/bill-1": stopped, ...Object.fromEntries(removed.map((id) => [`billOccurrences/${id}`, deleted])),
      });
    });

    it("falla si no puede leer una cuota, en vez de dejarla viva sin avisar", async () => {
      withDocuments({ ...documents, "billOccurrences/dañada": { billId: "bill-1" } });

      await expect(stopRepeatingBill("space-1", "bill-1", "skip")).rejects.toThrow();
      expect(writes).toEqual({});
    });

    it("falla sin escribir si el pago no existe o la lista no llega del servidor", async () => {
      withDocuments({});
      await expect(stopRepeatingBill("space-1", "bill-1", "keep")).rejects.toThrow("Obligación no encontrada: bill-1");

      withDocuments(documents);
      (getDocsFromServer as jest.Mock).mockRejectedValue(new Error("sin conexión"));
      await expect(stopRepeatingBill("space-1", "bill-1", "keep")).rejects.toThrow("sin conexión");
      expect(writes).toEqual({});
    });
  });

  describe("createMissingBillOccurrences", () => {
    const plan = jest.fn((current: Bill) => ["2099-01-10", "2099-02-10"].map((day) => ({
      id: `bill-1_${day}`, billId: current.id, dueAt: new Date(`${day}T15:00:00Z`), amountMinor: current.defaultAmountMinor,
    })));
    beforeEach(() => plan.mockClear());

    it("crea lo que falta con los datos vigentes y no reescribe una cuota que ya existe", async () => {
      withDocuments({
        "bills/bill-1": bill({ defaultAmountMinor: 95_000 }),
        "billOccurrences/bill-1_2099-01-10": cuota({ status: "skipped" }),
      });

      const created = await createMissingBillOccurrences("space-1", "bill-1", plan);

      expect(created.map(({ id }) => id)).toEqual(["bill-1_2099-02-10"]);
      expect(writes).toEqual({
        // Sin esta escritura, «dejar de repetir» no detectaría la cuota recién creada.
        "bills/bill-1": { updatedAt: expect.any(Date) },
        "billOccurrences/bill-1_2099-02-10": expect.objectContaining({
          billId: "bill-1", status: "scheduled", amountMinor: 95_000, schemaVersion: 2,
        }),
      });
    });

    it.each([
      ["ya no se repite", { "bills/bill-1": bill({ recurrence: null }) }],
      ["está inactivo", { "bills/bill-1": bill({ active: false }) }],
      ["ya no existe", {}],
    ])("no crea nada si el pago %s en el servidor", async (_case, stored) => {
      withDocuments(stored);

      await expect(createMissingBillOccurrences("space-1", "bill-1", plan)).resolves.toEqual([]);
      expect(plan).not.toHaveBeenCalled();
      expect(writes).toEqual({});
    });

    it("no escribe nada si todas las cuotas ya existen", async () => {
      withDocuments({
        "bills/bill-1": bill(),
        "billOccurrences/bill-1_2099-01-10": cuota(),
        "billOccurrences/bill-1_2099-02-10": cuota(),
      });

      await expect(createMissingBillOccurrences("space-1", "bill-1", plan)).resolves.toEqual([]);
      expect(writes).toEqual({});
    });
  });
});
