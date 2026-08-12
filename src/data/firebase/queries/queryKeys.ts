// Fábrica central de query keys (plan §11, ADR-0002). Las categorías siguen
// viviendo hoy en la colección raíz legado `categories` (ADR-0006: la
// migración a `spaces/{spaceId}/categories` es alcance de PR-05), así que la
// key se ancla al uid, no a un spaceId que todavía no existe como concepto
// persistido. Cuando S-04.3+PR-05 introduzcan Space, esta clave cambia a
// `["space", spaceId, "categories"]` como sugiere el plan — un cambio
// localizado aquí, no en cada pantalla consumidora.
export const queryKeys = {
  categories: (uid: string) => ["categories", uid] as const,
};
