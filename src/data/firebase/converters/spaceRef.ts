import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { SpaceRef } from "../../../models/Space";

// Valida `users/{uid}/spaceRefs/{spaceId}` (plan §10, índice denormalizado).
// El propio id del documento ES el spaceId — no se duplica como campo.
const spaceRefSchema = z.object({
  role: z.enum(["owner", "editor", "viewer"]),
});

export const spaceRefFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): SpaceRef => {
  const parsed = spaceRefSchema.parse(snapshot.data());
  return { spaceId: snapshot.id, role: parsed.role };
};
