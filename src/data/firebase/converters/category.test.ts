import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { categoryFromFirestore } from "./category";

// Fake mínimo: el converter solo lee `.id` y `.data()`, el resto de la
// interfaz de QueryDocumentSnapshot no aplica en runtime de Jest (sin
// conexión real a Firestore).
const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("categoryFromFirestore", () => {
  it("mapea un documento válido, convirtiendo Timestamp a Date", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
    const snapshot = fakeSnapshot("cat-1", {
      name: "Transporte",
      type: "Gasto",
      icon: "directions-car",
      color: "#3BC3FD",
      userId: "u1",
      archivedAt: null,
      createdAt,
      updatedAt: createdAt,
    });

    const category = categoryFromFirestore(snapshot);

    expect(category).toEqual({
      id: "cat-1",
      name: "Transporte",
      type: "Gasto",
      icon: "directions-car",
      color: "#3BC3FD",
      userId: "u1",
      archivedAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
  });

  it("acepta un documento sin archivedAt/createdAt/updatedAt", () => {
    const snapshot = fakeSnapshot("cat-2", {
      name: "Salario",
      type: "Ingreso",
      icon: "work",
      color: "#37CAA0",
      userId: "u1",
    });

    const category = categoryFromFirestore(snapshot);

    expect(category.archivedAt).toBeNull();
    expect(category.createdAt).toBeUndefined();
    expect(category.updatedAt).toBeUndefined();
  });

  it("rechaza un documento con forma inválida (falla rápido, no silenciosamente)", () => {
    const snapshot = fakeSnapshot("cat-bad", {
      name: "Sin tipo",
      icon: "category",
      color: "#000",
      // type ausente: el esquema exige "Ingreso" | "Gasto"
    });

    expect(() => categoryFromFirestore(snapshot)).toThrow();
  });
});
