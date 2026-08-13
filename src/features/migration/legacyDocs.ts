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
