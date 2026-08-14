import { filterLegacyDatasetByUid, LegacyDataset } from "./legacyDocs";

const dataset: LegacyDataset = {
  transactions: [
    { id: "tx-alice", data: { userId: "alice-uid" } },
    { id: "tx-bob", data: { userId: "bob-uid" } },
    { id: "tx-orphan", data: {} },
  ],
  payments: [
    { id: "pay-alice", data: { userId: "alice-uid" } },
    { id: "pay-bob", data: { userId: "bob-uid" } },
  ],
  categories: [
    { id: "cat-alice", data: { userId: "alice-uid" } },
    { id: "cat-bob", data: { userId: "bob-uid" } },
  ],
};

describe("filterLegacyDatasetByUid", () => {
  it("deja solo los documentos del uid pedido en las tres colecciones", () => {
    const filtered = filterLegacyDatasetByUid(dataset, "alice-uid");

    expect(filtered.transactions.map((d) => d.id)).toEqual(["tx-alice"]);
    expect(filtered.payments.map((d) => d.id)).toEqual(["pay-alice"]);
    expect(filtered.categories.map((d) => d.id)).toEqual(["cat-alice"]);
  });

  it("un documento huérfano (sin userId) nunca pertenece a ningún uid", () => {
    const filtered = filterLegacyDatasetByUid(dataset, "bob-uid");
    expect(filtered.transactions.map((d) => d.id)).toEqual(["tx-bob"]);
  });

  it("un uid sin documentos devuelve colecciones vacías, no un error", () => {
    const filtered = filterLegacyDatasetByUid(dataset, "carol-uid");
    expect(filtered).toEqual({ transactions: [], payments: [], categories: [] });
  });
});
