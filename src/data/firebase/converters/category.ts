import { z } from "zod";
import { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Category } from "../../../models/Category";
import { toOptionalDate } from "../../../utils";

// Valida la forma de un documento `categories` de Firestore en runtime
// (plan §11: "converters con validación runtime, preferentemente Zod").
// Timestamp/fechas se resuelven aparte con `toOptionalDate` porque Zod no
// conoce el tipo `Timestamp` del SDK de Firestore.
const categorySchema = z.object({
  name: z.string().min(1),
  type: z.enum(["Ingreso", "Gasto"]),
  icon: z.string().min(1),
  color: z.string().min(1),
  userId: z.string().min(1).optional(),
});

export const categoryFromFirestore = (
  snapshot: QueryDocumentSnapshot<DocumentData>
): Category => {
  const raw = snapshot.data();
  const parsed = categorySchema.parse(raw);

  return {
    id: snapshot.id,
    ...parsed,
    archivedAt: toOptionalDate(raw.archivedAt) ?? null,
    createdAt: toOptionalDate(raw.createdAt) ?? undefined,
    updatedAt: toOptionalDate(raw.updatedAt) ?? undefined,
  };
};
