import { MaterialIcons } from "@expo/vector-icons";
import type { SpaceCategory } from "@/src/models/SpaceCategory";
import { suggestedCategoriesFor } from "./suggestedCategories";

const own = (overrides: Partial<SpaceCategory>): SpaceCategory => ({
  id: "c1", name: "Mercado", type: "expense", icon: "home", color: "#fff", createdBy: "u1",
  createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2, ...overrides,
});
const names = (...args: Parameters<typeof suggestedCategoriesFor>) => suggestedCategoriesFor(...args).map(({ name }) => name);

it("ofrece todas a un espacio nuevo, sin nombres repetidos", () => {
  expect(names("expense", [])).toHaveLength(34);
  expect(new Set(names("expense", [])).size).toBe(34);
  expect(names("income", [])).toHaveLength(8);
});

it("no ofrece una que ya existe, sin distinguir tildes ni mayúsculas", () => {
  expect(names("expense", [own({ name: " educacion " })])).not.toContain("Educación");
});

it("no vuelve a ofrecer una archivada", () => {
  expect(names("expense", [own({ archivedAt: new Date() })])).not.toContain("Mercado");
});

it("una categoría de ingreso no oculta la de gasto con el mismo nombre", () => {
  expect(names("expense", [own({ name: "Otros", type: "income" })])).toContain("Otros");
});

it("usa iconos que existen", () => {
  const icons = MaterialIcons.glyphMap ?? jest.requireActual("@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialIcons.json");
  for (const { icon } of [...suggestedCategoriesFor("expense", []), ...suggestedCategoriesFor("income", [])]) expect(icons).toHaveProperty([icon]);
});
