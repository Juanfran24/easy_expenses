import { DocumentData, DocumentSnapshot, Timestamp } from "firebase/firestore";
import { cutoverFlagFromFirestore } from "./cutoverFlag";

const fakeSnapshot = (
  id: string,
  data: DocumentData | undefined
): DocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as DocumentSnapshot<DocumentData>);

describe("cutoverFlagFromFirestore", () => {
  it("mapea un flag activado (schemaVersion 2), convirtiendo Timestamp a Date", () => {
    const activatedAt = Timestamp.fromDate(new Date("2026-08-14T00:00:00.000Z"));
    const snapshot = fakeSnapshot("alice-uid", {
      uid: "alice-uid",
      schemaVersion: 2,
      activatedAt,
    });

    expect(cutoverFlagFromFirestore(snapshot)).toEqual({
      uid: "alice-uid",
      schemaVersion: 2,
      activatedAt: new Date("2026-08-14T00:00:00.000Z"),
    });
  });

  it("mapea un flag sin activar (schemaVersion 1) sin activatedAt", () => {
    const snapshot = fakeSnapshot("bob-uid", {
      uid: "bob-uid",
      schemaVersion: 1,
    });

    const flag = cutoverFlagFromFirestore(snapshot);
    expect(flag.schemaVersion).toBe(1);
    expect(flag.activatedAt).toBeUndefined();
  });

  it("rechaza un schemaVersion fuera de 1/2", () => {
    const snapshot = fakeSnapshot("bad-uid", { uid: "bad-uid", schemaVersion: 3 });
    expect(() => cutoverFlagFromFirestore(snapshot)).toThrow();
  });

  it("rechaza un documento sin uid", () => {
    const snapshot = fakeSnapshot("bad-uid-2", { schemaVersion: 1 });
    expect(() => cutoverFlagFromFirestore(snapshot)).toThrow();
  });
});
