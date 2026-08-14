import { addDoc, collection, deleteField, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore";
import {
  createBillOccurrence,
  getBillOccurrence,
  listBillOccurrences,
  updateBillOccurrence,
} from "./billOccurrencesRepository";

jest.mock("../../../database", () => ({ database: {} }));

jest.mock("firebase/firestore", () => ({
  ...jest.requireActual("firebase/firestore"),
  collection: jest.fn(() => ({ __type: "collection" })),
  doc: jest.fn(() => ({ __type: "doc" })),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  where: jest.fn(),
  addDoc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  deleteField: jest.fn(() => "__deleteField__"),
}));

const mockedAddDoc = addDoc as jest.Mock;
const mockedGetDoc = getDoc as jest.Mock;
const mockedGetDocs = getDocs as jest.Mock;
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
