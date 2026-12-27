import {
  DocumentData,
  DocumentSnapshot,
  Timestamp,
} from "firebase/firestore";
import { spaceFromFirestore } from "./space";

// Fake mínimo: el converter solo lee `.id`, `.data()` (mismo patrón que
// category.test.ts). `getSpace` usa `getDoc`, no `getDocs`, así que aquí el
// snapshot es un `DocumentSnapshot`, no un `QueryDocumentSnapshot`.
const fakeSnapshot = (
  id: string,
  data: DocumentData
): DocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as DocumentSnapshot<DocumentData>);

describe("spaceFromFirestore", () => {
  it("mapea un documento válido, convirtiendo Timestamp a Date", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
    const snapshot = fakeSnapshot("space-1", {
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const space = spaceFromFirestore(snapshot);

    expect(space).toEqual({
      id: "space-1",
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("rechaza un tipo de espacio fuera de personal/household/group", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("space-bad", {
      name: "Raro",
      type: "empresa",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => spaceFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un schemaVersion distinto de 2", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("space-bad-2", {
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
    });

    expect(() => spaceFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un documento sin createdAt/updatedAt (campos obligatorios en Space, a diferencia de Category)", () => {
    const snapshot = fakeSnapshot("space-bad-3", {
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      schemaVersion: 2,
    });

    expect(() => spaceFromFirestore(snapshot)).toThrow();
  });
});
