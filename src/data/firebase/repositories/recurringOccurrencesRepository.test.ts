import { addDoc, deleteField, doc, getDoc, getDocs, setDoc, where } from "firebase/firestore";
import {
  createRecurringOccurrence,
  createRecurringOccurrenceWithId,
  getRecurringOccurrence,
  listRecurringOccurrences,
  updateRecurringOccurrence,
} from "./recurringOccurrencesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  where: jest.fn(),
  addDoc: jest.fn(),
  setDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

const mockedAddDoc = addDoc as jest.Mock;
const mockedSetDoc = setDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
const mockedWhere = where as jest.Mock;

beforeEach(() => {
  (doc as jest.Mock).mockClear();
  mockedWhere.mockClear();
  mockedAddDoc.mockReset();
  mockedSetDoc.mockReset();
  mockedGetDoc.mockReset();
  mockedGetDocs.mockReset();
});

describe("listRecurringOccurrences", () => {
  it("mapea los documentos a RecurringOccurrence[] sin filtrar por ruleId", async () => {
    const now = new Date();
    mockedGetDocs.mockResolvedValue({
      docs: [
        {
          id: "occ-1",
          data: () => ({
            ruleId: "rule-1",
            occurredAt: now,
            amountMinor: 50_000,
            status: "pending",
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          }),
        },
      ],
    });

    const occurrences = await listRecurringOccurrences("space-1");

    expect(occurrences).toHaveLength(1);
    expect(mockedWhere).not.toHaveBeenCalled();
  });

  it("filtra por ruleId cuando se provee", async () => {
    mockedGetDocs.mockResolvedValue({ docs: [] });

    await listRecurringOccurrences("space-1", "rule-1");

    expect(mockedWhere).toHaveBeenCalledWith("ruleId", "==", "rule-1");
  });
});

describe("getRecurringOccurrence", () => {
  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(getRecurringOccurrence("space-1", "occ-missing")).rejects.toThrow(
      "Ocurrencia recurrente no encontrada: occ-missing"
    );
  });
});

describe("createRecurringOccurrence", () => {
  it("rechaza un amountMinor no seguro antes de escribir", async () => {
    await expect(
      createRecurringOccurrence("space-1", { ruleId: "rule-1", occurredAt: new Date(), amountMinor: 0 })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedAddDoc).not.toHaveBeenCalled();
  });

  it("crea la ocurrencia siempre como 'pending'", async () => {
    mockedAddDoc.mockResolvedValue({ id: "occ-new" });

    const occurrence = await createRecurringOccurrence("space-1", {
      ruleId: "rule-1",
      occurredAt: new Date("2026-09-01"),
      amountMinor: 50_000,
    });

    expect(occurrence.id).toBe("occ-new");
    expect(occurrence.status).toBe("pending");
    const payload = mockedAddDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ ruleId: "rule-1", status: "pending", schemaVersion: 2 });
  });
});

describe("createRecurringOccurrenceWithId", () => {
  it("rechaza un amountMinor no seguro antes de escribir", async () => {
    await expect(
      createRecurringOccurrenceWithId("space-1", "rule-1_2026-09-01", {
        ruleId: "rule-1",
        occurredAt: new Date(),
        amountMinor: 0,
      })
    ).rejects.toThrow(/Monto inválido/);
    expect(mockedSetDoc).not.toHaveBeenCalled();
  });

  it("crea la ocurrencia con el id determinista provisto, siempre 'pending'", async () => {
    mockedSetDoc.mockResolvedValue(undefined);

    const occurrence = await createRecurringOccurrenceWithId("space-1", "rule-1_2026-09-01", {
      ruleId: "rule-1",
      occurredAt: new Date("2026-09-01"),
      amountMinor: 50_000,
    });

    expect(occurrence.id).toBe("rule-1_2026-09-01");
    expect(occurrence.status).toBe("pending");
    expect(mockedSetDoc).toHaveBeenCalledTimes(1);
    const payload = mockedSetDoc.mock.calls[0][1];
    expect(payload).toMatchObject({ ruleId: "rule-1", status: "pending", schemaVersion: 2 });
  });
});

describe("updateRecurringOccurrence", () => {
  const existingOccurrence = (overrides: Record<string, unknown> = {}) => ({
    id: "occ-1",
    data: () => ({
      ruleId: "rule-1",
      occurredAt: new Date("2026-09-01"),
      amountMinor: 50_000,
      status: "pending",
      createdAt: new Date("2026-08-01"),
      updatedAt: new Date("2026-08-01"),
      schemaVersion: 2,
      ...overrides,
    }),
  });

  it("lanza si la ocurrencia no existe", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => false });

    await expect(
      updateRecurringOccurrence("space-1", "occ-missing", { status: "confirmed" })
    ).rejects.toThrow("Ocurrencia recurrente no encontrada: occ-missing");
  });

  it("permite pending -> confirmed con transacción vinculada nueva", async () => {
    mockedGetDoc.mockResolvedValue({ exists: () => true, ...existingOccurrence() });

    const result = await updateRecurringOccurrence("space-1", "occ-1", {
      status: "confirmed",
      confirmedAt: new Date("2026-09-01"),
      linkedTransactionId: "tx-1",
    });

    expect(result.id).toBe("occ-1");
  });

  it("rechaza volver a vincular una ocurrencia ya confirmada", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({ status: "confirmed", linkedTransactionId: "tx-1" }),
    });

    await expect(
      updateRecurringOccurrence("space-1", "occ-1", { linkedTransactionId: "tx-2" })
    ).rejects.toThrow(/ya tiene una transacción vinculada/);
  });

  it("rechaza pending -> skipped -> confirmed (skipped es terminal)", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({ status: "skipped" }),
    });

    await expect(
      updateRecurringOccurrence("space-1", "occ-1", { status: "confirmed" })
    ).rejects.toThrow(/No se puede cambiar el estado/);
  });

  it("acepta null en confirmedAt/linkedTransactionId como deleteField", async () => {
    mockedGetDoc.mockResolvedValue({
      exists: () => true,
      ...existingOccurrence({
        status: "confirmed",
        confirmedAt: new Date("2026-09-01"),
        linkedTransactionId: "tx-1",
      }),
    });

    await updateRecurringOccurrence("space-1", "occ-1", {
      confirmedAt: null,
      linkedTransactionId: null,
    });

    expect(deleteField).toHaveBeenCalled();
  });
});
