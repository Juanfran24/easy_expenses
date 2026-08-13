import { SpaceCategory } from "../../models/SpaceCategory";
import { isSpaceCategoryArchived, selectableSpaceCategories } from "./spaceCategoryHelpers";

const makeCategory = (overrides: Partial<SpaceCategory> = {}): SpaceCategory => ({
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

describe("isSpaceCategoryArchived", () => {
  it("refleja si archivedAt tiene valor", () => {
    expect(isSpaceCategoryArchived(makeCategory({ archivedAt: null }))).toBe(false);
    expect(isSpaceCategoryArchived(makeCategory({ archivedAt: new Date() }))).toBe(true);
  });
});

describe("selectableSpaceCategories", () => {
  it("filtra por tipo y excluye archivadas", () => {
    const categories = [
      makeCategory({ id: "a", type: "expense", archivedAt: null }),
      makeCategory({ id: "b", type: "expense", archivedAt: new Date() }),
      makeCategory({ id: "c", type: "income", archivedAt: null }),
    ];

    expect(selectableSpaceCategories(categories, "expense").map((c) => c.id)).toEqual(["a"]);
  });

  it("conserva una categoría archivada si su id está en keepIds", () => {
    const categories = [
      makeCategory({ id: "a", type: "expense", archivedAt: null }),
      makeCategory({ id: "b", type: "expense", archivedAt: new Date() }),
    ];

    expect(
      selectableSpaceCategories(categories, "expense", ["b"]).map((c) => c.id)
    ).toEqual(["a", "b"]);
  });
});
