import { Firestore, getFirestore } from "firebase-admin/firestore";
import {
  buildCategoryMigrationPlan,
  CategoryMigrationCandidate,
  CategoryMigrationPlan,
} from "../../src/features/migration/categoryMigrationPlan";
import { filterLegacyDatasetByUid } from "../../src/features/migration/legacyDocs";
import { getAdminApp } from "./adminApp";
import { ensureLegacyUserSpace } from "./ensureLegacyUserSpace";
import { fetchLegacyDataset } from "./fetchLegacyCollections";
import { fetchPersonalSpacesByOwner } from "./fetchPersonalSpaces";

export interface CategoryMigrationRunOptions {
  // false (default de la CLI): calcula qué pasaría sin escribir nada.
  // true: escribe de verdad en `spaces/{spaceId}/categories`.
  apply: boolean;
  // S-05.8a (plan §12.3 paso 5: "migrar un usuario interno"): sin `uid`,
  // corre sobre todos los usuarios legado (comportamiento previo, sin
  // cambios). Con `uid`, acota el dataset a ese usuario antes de construir
  // el plan — el resto de usuarios ni siquiera entra al cálculo.
  uid?: string;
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
  // Bootstrap real (S-05.8b): un uid acotado + apply real es exactamente
  // "migrar un usuario interno" (plan §12.3 paso 5) — si ese usuario nunca
  // abrió la app v2 real, no tiene `spaces/{spaceId}` todavía. Fuera de ese
  // caso (preview, o el run masivo sin uid) no se crea nada: seguir
  // reportando `missingSpace` ahí es la lectura honesta de lo que existe.
  if (options.uid && options.apply) {
    await ensureLegacyUserSpace(options.uid);
  }
  const fullDataset = await fetchLegacyDataset();
  const dataset = options.uid
    ? filterLegacyDatasetByUid(fullDataset, options.uid)
    : fullDataset;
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
