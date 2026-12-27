import { buildDryRunReport } from "./dryRunReport";
import {
  ALICE_UID,
  BOB_UID,
  legacyFixtureDataset,
} from "./fixtures/legacyFixtures";

describe("buildDryRunReport", () => {
  const report = buildDryRunReport(legacyFixtureDataset);

  it("cuenta los documentos por colección", () => {
    expect(report.documentCounts).toEqual({
      transactions: 9,
      payments: 6,
      categories: 4,
    });
  });

  it("agrupa por usuario, excluyendo documentos huérfanos del conteo de su dueño", () => {
    expect(report.users).toEqual([
      {
        userId: ALICE_UID,
        transactionCount: 7, // tx-1,2,3,4,6,7,8 (tx-5 es huérfana)
        paymentCount: 5, // pay-1,2,3,4,6 (pay-5 es huérfano)
        categoryCount: 3, // cat-alice-salario, cat-alice-comida, cat-alice-comida-dup
      },
      {
        userId: BOB_UID,
        transactionCount: 1,
        paymentCount: 0,
        categoryCount: 0,
      },
    ]);
  });

  it("reporta el resumen exacto de hallazgos de los fixtures", () => {
    expect(report.summary).toEqual({
      orphans: 3, // tx-5, pay-5, cat-orphan
      nonIntegerAmounts: 2, // tx-3, pay-5
      unresolvedCategories: 2, // tx-4, pay-4
      needsReview: 5, // tx-6, tx-7, pay-2, pay-3, cat-alice-comida-dup
      duplicateIds: 0,
    });
  });

  it("no genera hallazgos para documentos limpios (tx-1, tx-2, tx-8, tx-bob-1, pay-1, pay-6)", () => {
    const cleanIds = new Set(["tx-1", "tx-2", "tx-8", "tx-bob-1", "pay-1", "pay-6"]);
    const issuesOnCleanDocs = report.issues.filter((issue) => cleanIds.has(issue.docId));
    expect(issuesOnCleanDocs).toEqual([]);
  });

  it("marca tx-3 como monto no entero", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        collection: "transactions",
        docId: "tx-3",
        kind: "nonIntegerAmount",
      })
    );
  });

  it("marca tx-4 como categoría sin resolver", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        collection: "transactions",
        docId: "tx-4",
        kind: "unresolvedCategory",
      })
    );
  });

  it("marca tx-5 como huérfana y no le suma un segundo hallazgo de categoría", () => {
    const tx5Issues = report.issues.filter((issue) => issue.docId === "tx-5");
    expect(tx5Issues).toEqual([
      expect.objectContaining({ collection: "transactions", docId: "tx-5", kind: "orphan" }),
    ]);
  });

  it("marca tx-6 y tx-7 como recurrencia fija incompleta", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({ docId: "tx-6", kind: "needsReview" })
    );
    expect(report.issues).toContainEqual(
      expect.objectContaining({ docId: "tx-7", kind: "needsReview" })
    );
  });

  it("marca pay-2 (varias categorías) y pay-3 (sin categoría) como needsReview", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({ docId: "pay-2", kind: "needsReview" })
    );
    expect(report.issues).toContainEqual(
      expect.objectContaining({ docId: "pay-3", kind: "needsReview" })
    );
  });

  it("marca pay-4 como categoría sin resolver", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({ docId: "pay-4", kind: "unresolvedCategory" })
    );
  });

  it("marca pay-5 como huérfano y con monto no entero, sin ruido de categoría", () => {
    const pay5Issues = report.issues.filter((issue) => issue.docId === "pay-5");
    expect(pay5Issues.map((issue) => issue.kind).sort()).toEqual([
      "nonIntegerAmount",
      "orphan",
    ]);
  });

  it("marca cat-orphan como huérfana y cat-alice-comida-dup como nombre duplicado", () => {
    expect(report.issues).toContainEqual(
      expect.objectContaining({ collection: "categories", docId: "cat-orphan", kind: "orphan" })
    );
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        collection: "categories",
        docId: "cat-alice-comida-dup",
        kind: "needsReview",
      })
    );
  });

  it("detecta ids duplicados dentro de la misma colección de entrada", () => {
    const duplicateReport = buildDryRunReport({
      transactions: [
        { id: "tx-dup", data: { name: "A", amount: 1000, userId: "alice-uid" } },
        { id: "tx-dup", data: { name: "B", amount: 2000, userId: "alice-uid" } },
      ],
      payments: [],
      categories: [],
    });

    expect(duplicateReport.summary.duplicateIds).toBe(2);
    expect(
      duplicateReport.issues.filter((issue) => issue.kind === "duplicateId")
    ).toHaveLength(2);
  });
});
