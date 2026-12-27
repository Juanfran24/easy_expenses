import { z } from "zod";
import { DocumentData, DocumentSnapshot } from "firebase/firestore";
import { Space } from "../../../models/Space";
import { toDate } from "../../../utils";

// Valida la forma de un documento `spaces/{spaceId}` (plan §9/§11, ADR-0006).
// A diferencia de Category, `createdAt`/`updatedAt` son obligatorios en
// Space (no opcionales): se resuelven con `toDate` (lanza si falta), no con
// `toOptionalDate`. `DocumentSnapshot`, no `QueryDocumentSnapshot`: este
// converter se usa con `getDoc` (un espacio concreto), no con `getDocs`.
const spaceSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["personal", "household", "group"]),
  baseCurrency: z.string().min(1),
  timezone: z.string().min(1),
  ownerId: z.string().min(1),
  schemaVersion: z.literal(2),
});

export const spaceFromFirestore = (
  snapshot: DocumentSnapshot<DocumentData>
): Space => {
  const raw = snapshot.data();
  const parsed = spaceSchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    createdAt: toDate(raw?.createdAt),
    updatedAt: toDate(raw?.updatedAt),
  };
};
