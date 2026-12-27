// Forma mínima de un documento legado ya leído de Firestore (root
// `transactions`/`payments`/`categories`, plan §12.2). Deliberadamente
// laxa (`data: Record<string, unknown>`, no `Transaction`/`Payment`/
// `Category` estrictos): parte del trabajo del dry-run es precisamente
// detectar campos ausentes o mal formados, así que asumir la forma fuerte
// de antemano ocultaría los casos que debe reportar.
export type LegacyCollectionName = "transactions" | "payments" | "categories";

export interface RawLegacyDoc {
  id: string;
  data: Record<string, unknown>;
}

export interface LegacyDataset {
  transactions: RawLegacyDoc[];
  payments: RawLegacyDoc[];
  categories: RawLegacyDoc[];
}

// S-05.8a (plan §12.3 paso 5: "migrar un usuario interno"): hasta esta
// sesión, `fetchLegacyDataset` (Admin SDK) siempre traía TODOS los usuarios
// a la vez — correcto para el dry-run agregado de S-05.1, pero un cutover
// real necesita poder acotar un run a un solo uid, sin arrastrar al resto.
// Puro y testeable sin Firestore: filtra un dataset ya leído, no cambia
// cómo se lee. Un documento sin `userId` (huérfano, plan §12.2) nunca
// pertenece a ningún uid, así que queda fuera de cualquier filtro.
export const filterLegacyDatasetByUid = (
  dataset: LegacyDataset,
  uid: string
): LegacyDataset => {
  const ownedByUid = (raw: RawLegacyDoc) => raw.data.userId === uid;
  return {
    transactions: dataset.transactions.filter(ownedByUid),
    payments: dataset.payments.filter(ownedByUid),
    categories: dataset.categories.filter(ownedByUid),
  };
};
