import { buildCategoryMigrationPlan } from "./categoryMigrationPlan";
import { ALICE_UID, BOB_UID, legacyFixtureDataset } from "./fixtures/legacyFixtures";

describe("buildCategoryMigrationPlan", () => {
  const plan = buildCategoryMigrationPlan(legacyFixtureDataset);

  it("migra 1:1 cada categoría real, incluidos los nombres duplicados", () => {
    const realCandidates = plan.candidates.filter((candidate) => candidate.source === "real");
    expect(realCandidates.map((candidate) => candidate.legacyId).sort()).toEqual([
      "cat-alice-comida",
      "cat-alice-comida-dup",
      "cat-alice-salario",
    ]);
    expect(realCandidates).toContainEqual(
      expect.objectContaining({
        ownerUserId: ALICE_UID,
        legacyId: "cat-alice-salario",
        source: "real",
        name: "Salario",
        type: "income",
      })
    );
  });

  it("materializa solo los ids default- realmente referenciados, deduplicados por usuario", () => {
    const defaultCandidates = plan.candidates.filter((candidate) => candidate.source === "default");
    expect(defaultCandidates).toEqual([
      expect.objectContaining({
        ownerUserId: ALICE_UID,
        legacyId: "default-Gasto-Entretenimiento",
        source: "default",
        name: "Entretenimiento",
        type: "expense",
        icon: "movie",
      }),
      expect.objectContaining({
        ownerUserId: BOB_UID,
        legacyId: "default-Ingreso-Otros",
        source: "default",
        name: "Otros",
        type: "income",
      }),
    ]);
  });

  it("no propone candidato para un default- ya cubierto por una categoría real del mismo nombre+tipo", () => {
    // cat-alice-comida ya es "Alimentación"/Gasto real; si algún fixture
    // futuro referenciara "default-Gasto-Alimentación" no debería duplicarse.
    const plan2 = buildCategoryMigrationPlan({
      transactions: [
        {
          id: "tx-x",
          data: { userId: ALICE_UID, category: "default-Gasto-Alimentación" },
        },
      ],
      payments: [],
      categories: legacyFixtureDataset.categories,
    });
    const defaultCandidates = plan2.candidates.filter((c) => c.source === "default");
    expect(defaultCandidates).toEqual([]);
  });

  it("reporta un total de 5 candidatos y 3 hallazgos para los fixtures compartidos", () => {
    expect(plan.candidates).toHaveLength(5);
    expect(plan.issues).toHaveLength(3);
  });

  it("marca cat-orphan como huérfana, sin candidato", () => {
    expect(plan.candidates.some((c) => c.legacyId === "cat-orphan")).toBe(false);
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "cat-orphan", kind: "orphan" })
    );
  });

  it("marca cat-alice-comida-dup como needsReview por nombre duplicado, pero igual la migra", () => {
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "cat-alice-comida-dup", kind: "needsReview" })
    );
    expect(plan.candidates.some((c) => c.legacyId === "cat-alice-comida-dup")).toBe(true);
  });

  it("marca la referencia a cat-inexistente como unresolvedCategory una sola vez pese a aparecer en tx-4 y pay-4", () => {
    const unresolved = plan.issues.filter(
      (issue) => issue.legacyId === "cat-inexistente" && issue.kind === "unresolvedCategory"
    );
    expect(unresolved).toHaveLength(1);
    expect(unresolved[0].ownerUserId).toBe(ALICE_UID);
  });

  it("nunca propone tocar un documento de transactions/payments (alcance aditivo, solo categorías nuevas)", () => {
    for (const candidate of plan.candidates) {
      expect(candidate).not.toHaveProperty("transactionId");
      expect(candidate).not.toHaveProperty("paymentId");
    }
  });

  it("ignora referencias de documentos huérfanos (sin userId) sin lanzar", () => {
    const orphanOnly = buildCategoryMigrationPlan({
      transactions: [{ id: "tx-orphan", data: { category: "default-Gasto-Salud" } }],
      payments: [],
      categories: [],
    });
    expect(orphanOnly.candidates).toEqual([]);
    expect(orphanOnly.issues).toEqual([]);
  });
});
