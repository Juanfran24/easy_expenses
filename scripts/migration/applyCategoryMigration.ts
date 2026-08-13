import { Firestore, getFirestore } from "firebase-admin/firestore";
import {
  buildCategoryMigrationPlan,
  CategoryMigrationCandidate,
  CategoryMigrationPlan,
} from "../../src/features/migration/categoryMigrationPlan";
import { getAdminApp } from "./adminApp";
import { fetchLegacyDataset } from "./fetchLegacyCollections";
import { fetchPersonalSpacesByOwner } from "./fetchPersonalSpaces";

export interface CategoryMigrationRunOptions {
  // false (default de la CLI): calcula qué pasaría sin escribir nada.
  // true: escribe de verdad en `spaces/{spaceId}/categories`.
  apply: boolean;
}

export interface CategoryMigrationRunResult {
  plan: CategoryMigrationPlan;
  created: CategoryMigrationCandidate[];
  skippedAlreadyMigrated: CategoryMigrationCandidate[];
  missingSpace: CategoryMigrationCandidate[];
  writesPerformed: number;
}

const fetchExistingCategoryLegacyIds = async (
  db: Firestore,
  spaceId: string
): Promise<Set<string>> => {
  const snapshot = await db.collection("spaces").doc(spaceId).collection("categories").get();
  const legacyIds = new Set<string>();
  for (const doc of snapshot.docs) {
    const legacyId = doc.data().legacyId;
    if (typeof legacyId === "string") legacyIds.add(legacyId);
  }
  return legacyIds;
};

// Orquesta el plan puro (`buildCategoryMigrationPlan`) contra Firestore
// real (Admin SDK): resuelve el espacio de cada candidato, comprueba
// idempotencia por `legacyId` (repetir no duplica, plan §12.1) y, solo si
// `apply: true`, escribe. Compartido por la CLI (scripts/migration/
// migrateCategories.ts) y por la prueba de integración contra el emulador
// para que ambas corran exactamente el mismo camino.
export const runCategoryMigration = async (
  options: CategoryMigrationRunOptions
): Promise<CategoryMigrationRunResult> => {
  const dataset = await fetchLegacyDataset();
  const plan = buildCategoryMigrationPlan(dataset);
  const spacesByOwner = await fetchPersonalSpacesByOwner();
  const db = getFirestore(getAdminApp());

  const created: CategoryMigrationCandidate[] = [];
  const skippedAlreadyMigrated: CategoryMigrationCandidate[] = [];
  const missingSpace: CategoryMigrationCandidate[] = [];
  let writesPerformed = 0;

  const candidatesBySpace = new Map<string, CategoryMigrationCandidate[]>();
  for (const candidate of plan.candidates) {
    const spaceId = spacesByOwner.get(candidate.ownerUserId);
    if (!spaceId) {
      missingSpace.push(candidate);
      continue;
    }
    const list = candidatesBySpace.get(spaceId) ?? [];
    list.push(candidate);
    candidatesBySpace.set(spaceId, list);
  }

  for (const [spaceId, candidates] of candidatesBySpace) {
    const existingLegacyIds = await fetchExistingCategoryLegacyIds(db, spaceId);

    for (const candidate of candidates) {
      if (existingLegacyIds.has(candidate.legacyId)) {
        skippedAlreadyMigrated.push(candidate);
        continue;
      }

      created.push(candidate);
      if (options.apply) {
        const now = new Date();
        await db
          .collection("spaces")
          .doc(spaceId)
          .collection("categories")
          .add({
            name: candidate.name,
            type: candidate.type,
            icon: candidate.icon,
            color: candidate.color,
            legacyId: candidate.legacyId,
            migratedAt: now,
            createdBy: candidate.ownerUserId,
            createdAt: now,
            updatedAt: now,
            schemaVersion: 2,
          });
        writesPerformed += 1;
      }
    }
  }

  return { plan, created, skippedAlreadyMigrated, missingSpace, writesPerformed };
};
