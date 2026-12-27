import { Firestore } from "firebase-admin/firestore";
import {
  OwnerMigrationContextByOwner,
  V2CategoryIndexEntry,
} from "../../src/features/migration/categoryResolution";

// Contexto por dueño (moneda + zona horaria del espacio, categorías v2 ya
// migradas por S-05.2) que `buildTransactionMigrationPlan` (S-05.3) y
// `buildBillMigrationPlan` (S-06.2, ADR-0011) necesitan para resolver cada
// referencia de categoría legado. Solo incluye a los usuarios que ya tienen
// espacio personal — los demás quedan fuera del mapa a propósito, así el
// plan puro los reporta como `missingSpace` sin que este orquestador tenga
// que duplicar esa lógica. Extraída de applyTransactionMigration.ts
// (S-05.3) a este archivo compartido en S-06.2, mismo criterio que
// ADR-0011 usó para `resolveV2CategoryId`: dos migraciones reales
// necesitaban exactamente el mismo cálculo.
export const fetchOwnerMigrationContext = async (
  db: Firestore,
  spacesByOwner: Map<string, string>
): Promise<OwnerMigrationContextByOwner> => {
  const contextByOwner: OwnerMigrationContextByOwner = new Map();

  await Promise.all(
    Array.from(spacesByOwner.entries()).map(async ([ownerId, spaceId]) => {
      const [spaceDoc, categoriesSnapshot] = await Promise.all([
        db.collection("spaces").doc(spaceId).get(),
        db.collection("spaces").doc(spaceId).collection("categories").get(),
      ]);

      const baseCurrency = spaceDoc.data()?.baseCurrency;
      const timezone = spaceDoc.data()?.timezone;
      if (
        typeof baseCurrency !== "string" ||
        baseCurrency.length === 0 ||
        typeof timezone !== "string" ||
        timezone.length === 0
      ) {
        return;
      }

      const categories: V2CategoryIndexEntry[] = categoriesSnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          legacyId: typeof data.legacyId === "string" ? data.legacyId : undefined,
          name: typeof data.name === "string" ? data.name : "",
          type: data.type === "income" || data.type === "expense" ? data.type : "expense",
        };
      });

      contextByOwner.set(ownerId, {
        spaceBaseCurrency: baseCurrency,
        spaceTimezone: timezone,
        categories,
      });
    })
  );

  return contextByOwner;
};
