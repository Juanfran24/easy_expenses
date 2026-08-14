import { buildCategoryIndex, resolveCategoryReference, resolveV2CategoryId } from "./categoryResolution";

const REAL_CATEGORY_DOCS = [
  {
    id: "cat-1",
    data: { name: "Salario", type: "Ingreso", userId: "alice-uid" },
  },
  {
    id: "cat-malformed",
    data: { name: "", type: "Gasto", userId: "alice-uid" },
  },
];

describe("buildCategoryIndex", () => {
  it("indexa solo los documentos con forma válida (userId/name/type)", () => {
    const index = buildCategoryIndex(REAL_CATEGORY_DOCS);
    expect(index.has("cat-1")).toBe(true);
    expect(index.has("cat-malformed")).toBe(false);
  });
});

describe("resolveCategoryReference", () => {
  const index = buildCategoryIndex(REAL_CATEGORY_DOCS);

  it("resuelve un id real que pertenece al mismo usuario", () => {
    expect(resolveCategoryReference("cat-1", "alice-uid", index)).toEqual({
      resolved: true,
      via: "real",
    });
  });

  it("no resuelve un id real que pertenece a otro usuario", () => {
    const result = resolveCategoryReference("cat-1", "bob-uid", index);
    expect(result.resolved).toBe(false);
  });

  it("resuelve un id sintético default- conocido aunque no exista un documento real", () => {
    expect(
      resolveCategoryReference("default-Gasto-Alimentación", "alice-uid", index)
    ).toEqual({ resolved: true, via: "default" });
  });

  it("no resuelve un id desconocido (ni real ni default)", () => {
    const result = resolveCategoryReference("cat-fantasma", "alice-uid", index);
    expect(result.resolved).toBe(false);
  });

  it("no resuelve cuando falta el id", () => {
    const result = resolveCategoryReference(undefined, "alice-uid", index);
    expect(result.resolved).toBe(false);
  });
});

// S-06.2 (ADR-0011): movida desde transactionMigrationPlan.ts (S-05.3) para
// que billMigrationPlan.ts la reutilice sin duplicarla. Cobertura directa
// aquí, además de la indirecta que ya ejercitan
// transactionMigrationPlan.test.ts/billMigrationPlan.test.ts a través de
// buildTransactionMigrationPlan/buildBillMigrationPlan.
describe("resolveV2CategoryId", () => {
  const index = buildCategoryIndex(REAL_CATEGORY_DOCS);

  it("resuelve una categoría real por su legacyId v2", () => {
    const result = resolveV2CategoryId("cat-1", "alice-uid", index, [
      { id: "v2-cat-1", legacyId: "cat-1", name: "Salario", type: "income" },
    ]);
    expect(result).toEqual({ resolved: true, categoryId: "v2-cat-1" });
  });

  it("no resuelve una categoría real que todavía no está migrada a v2", () => {
    const result = resolveV2CategoryId("cat-1", "alice-uid", index, []);
    expect(result.resolved).toBe(false);
  });

  it("resuelve un id sintético por nombre+tipo cuando el usuario ya tenía una categoría real equivalente (S-05.2 no la duplicó)", () => {
    const result = resolveV2CategoryId("default-Gasto-Alimentación", "alice-uid", index, [
      { id: "v2-cat-real", legacyId: "cat-alimentacion-real", name: "Alimentación", type: "expense" },
    ]);
    expect(result).toEqual({ resolved: true, categoryId: "v2-cat-real" });
  });

  it("resuelve un id sintético por su propio legacyId cuando no hay una categoría real equivalente", () => {
    const result = resolveV2CategoryId("default-Gasto-Alimentación", "alice-uid", index, [
      { id: "v2-cat-default", legacyId: "default-Gasto-Alimentación", name: "Alimentación", type: "expense" },
    ]);
    expect(result).toEqual({ resolved: true, categoryId: "v2-cat-default" });
  });

  it("no resuelve un id sintético cuando ni la real por nombre+tipo ni el sintético existen todavía en v2", () => {
    const result = resolveV2CategoryId("default-Gasto-Alimentación", "alice-uid", index, []);
    expect(result.resolved).toBe(false);
  });

  it("no resuelve un id que ni siquiera resuelve contra el índice legado (ni real ni default)", () => {
    const result = resolveV2CategoryId("cat-fantasma", "alice-uid", index, []);
    expect(result.resolved).toBe(false);
  });
});
