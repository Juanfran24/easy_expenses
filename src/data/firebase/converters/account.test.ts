import { DocumentData, QueryDocumentSnapshot, Timestamp } from "firebase/firestore";
import { accountFromFirestore } from "./account";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("accountFromFirestore", () => {
  it("mapea un documento válido, convirtiendo Timestamp a Date", () => {
    const createdAt = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
    const snapshot = fakeSnapshot("acc-1", {
      name: "Sin asignar",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      archivedAt: null,
      createdBy: "u1",
      createdAt,
      updatedAt: createdAt,
      schemaVersion: 2,
    });

    const account = accountFromFirestore(snapshot);

    expect(account).toEqual({
      id: "acc-1",
      name: "Sin asignar",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      archivedAt: null,
      createdBy: "u1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      schemaVersion: 2,
    });
  });

  it("acepta un documento sin color ni archivedAt (color es opcional, archivedAt ausente = no archivada)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("acc-2", {
      name: "Ahorros",
      type: "savings",
      currency: "COP",
      openingBalanceMinor: 500000,
      includeInTotal: true,
      sortOrder: 1,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    const account = accountFromFirestore(snapshot);

    expect(account.color).toBeUndefined();
    expect(account.archivedAt).toBeNull();
  });

  it("rechaza un tipo fuera de cash/checking/savings/wallet (sin tarjetas en v1, ADR-0004)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("acc-bad", {
      name: "Tarjeta",
      type: "credit",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => accountFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un openingBalanceMinor negativo (invariante de saldo, ADR-0003)", () => {
    const now = new Date();
    const snapshot = fakeSnapshot("acc-bad-2", {
      name: "Rota",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: -100,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    expect(() => accountFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un documento sin createdAt/updatedAt (obligatorios en Account)", () => {
    const snapshot = fakeSnapshot("acc-bad-3", {
      name: "Sin fechas",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: "u1",
      schemaVersion: 2,
    });

    expect(() => accountFromFirestore(snapshot)).toThrow();
  });
});
