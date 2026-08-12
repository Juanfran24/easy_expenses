import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { spaceRefFromFirestore } from "./spaceRef";

const fakeSnapshot = (
  id: string,
  data: DocumentData
): QueryDocumentSnapshot<DocumentData> =>
  ({ id, data: () => data } as unknown as QueryDocumentSnapshot<DocumentData>);

describe("spaceRefFromFirestore", () => {
  it("mapea un documento válido, usando el id del doc como spaceId", () => {
    const snapshot = fakeSnapshot("space-1", { role: "owner" });

    expect(spaceRefFromFirestore(snapshot)).toEqual({
      spaceId: "space-1",
      role: "owner",
    });
  });

  it("rechaza un rol fuera de owner/editor/viewer", () => {
    const snapshot = fakeSnapshot("space-bad", { role: "admin" });

    expect(() => spaceRefFromFirestore(snapshot)).toThrow();
  });
});
