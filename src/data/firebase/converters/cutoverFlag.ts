import { z } from "zod";
import { DocumentData, DocumentSnapshot } from "firebase/firestore";
import { CutoverFlag } from "../../../models/CutoverFlag";
import { toOptionalDate } from "../../../utils";

// Valida `cutoverFlags/{uid}` (S-05.8a, plan §12.3). `DocumentSnapshot`, no
// `QueryDocumentSnapshot`: se usa con `getDoc` de un uid concreto, igual
// criterio que converters/space.ts.
const cutoverFlagSchema = z.object({
  uid: z.string().min(1),
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
});

export const cutoverFlagFromFirestore = (
  snapshot: DocumentSnapshot<DocumentData>
): CutoverFlag => {
  const raw = snapshot.data();
  const parsed = cutoverFlagSchema.parse(raw);

  return {
    ...parsed,
    activatedAt: toOptionalDate(raw?.activatedAt) ?? undefined,
  };
};
