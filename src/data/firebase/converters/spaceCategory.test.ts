import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { spaceCategoryFromFirestore } from "./spaceCategory";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("spaceCategoryFromFirestore", () => {
  it("mapea un documento válido, convirtiendo Timestamp a Date", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
    const snapshot = fakeSnapshot("cat-1", {
      name: "Mercado",
      type: "expense",
      icon: "cart",
      color: "#37CAA0",
      legacyId: "legacy-1",
      createdBy: "u1",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const category = spaceCategoryFromFirestore(snapshot);

    expect(category).toEqual({
      id: "cat-1",
      name: "Mercado",
      type: "expense",
      icon: "cart",
      color: "#37CAA0",
      legacyId: "legacy-1",
      archivedAt: null,
      migratedAt: undefined,
      createdBy: "u1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("acepta un documento sin legacyId ni archivedAt (categoría creada directo en v2)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("cat-2", {
      name: "Salario",
      type: "income",
      icon: "wallet",
      color: "#2E7CF6",
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const category = spaceCategoryFromFirestore(snapshot);

    expect(category.legacyId).toBeUndefined();
    expect(category.archivedAt).toBeNull();
  });

  it('rechaza un type fuera de "income"/"expense" (no usa Ingreso/Gasto como v1, ADR-0008)', () => {
    const now = new Date();
    const snapshot = fakeSnapshot("cat-bad", {
      name: "Rota",
      type: "Gasto",
      icon: "cart",
      color: "#37CAA0",
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => spaceCategoryFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un documento sin createdAt/updatedAt", () => {
    const snapshot = fakeSnapshot("cat-bad-2", {
      name: "Sin fechas",
      type: "expense",
      icon: "cart",
      color: "#37CAA0",
      createdBy: "u1",
      schemaVersion: 2,
    });

    expect(() => spaceCategoryFromFirestore(snapshot)).toThrow();
  });
});
