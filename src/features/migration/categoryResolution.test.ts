import { buildCategoryIndex, resolveCategoryReference } from "./categoryResolution";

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
