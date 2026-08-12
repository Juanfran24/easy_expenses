import { DEFAULT_CATEGORIES, mergeWithDefaultCategories } from "./defaultCategories";
import { Category } from "../../models/Category";

describe("mergeWithDefaultCategories", () => {
  it("antepone los valores por defecto que el usuario no tiene todavía", () => {
    const result = mergeWithDefaultCategories([]);
    expect(result).toEqual(DEFAULT_CATEGORIES);
  });

  it("no duplica un valor por defecto que el usuario ya creó (mismo nombre+tipo)", () => {
    const userCategories: Category[] = [
      { id: "real-1", name: "Salario", type: "Ingreso", icon: "work", color: "#000" },
    ];

    const result = mergeWithDefaultCategories(userCategories);

    const salarioMatches = result.filter(
      (cat) => cat.name === "Salario" && cat.type === "Ingreso"
    );
    expect(salarioMatches).toHaveLength(1);
    expect(salarioMatches[0].id).toBe("real-1");
  });

  it("conserva un nombre repetido si el tipo es distinto (Ingreso Otros vs Gasto Otros)", () => {
    const result = mergeWithDefaultCategories([]);
    const otrosMatches = result.filter((cat) => cat.name === "Otros");
    expect(otrosMatches).toHaveLength(2);
    expect(otrosMatches.map((c) => c.type).sort()).toEqual(["Gasto", "Ingreso"]);
  });

  it("conserva las categorías reales del usuario al final de la lista", () => {
    const userCategories: Category[] = [
      { id: "real-1", name: "Freelance", type: "Ingreso", icon: "work", color: "#000" },
    ];

    const result = mergeWithDefaultCategories(userCategories);

    expect(result[result.length - 1]).toEqual(userCategories[0]);
  });
});
