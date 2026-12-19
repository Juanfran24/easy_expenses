// Fábrica central de query keys (plan §11, ADR-0002). Las categorías siguen
// viviendo hoy en la colección raíz legado `categories` (ADR-0006: la
// migración a `spaces/{spaceId}/categories` es alcance de PR-05), así que la
// key se ancla al uid, no a un spaceId. Esto sigue siendo así tras S-04.3:
// Space ya existe como concepto persistido, pero categorías no lo consume
// todavía — PR-05 es quien cambia esta clave a
// `["space", spaceId, "categories"]`, un cambio localizado aquí.
export const queryKeys = {
  categories: (uid: string) => ["categories", uid] as const,
  // Espacios a los que pertenece un usuario (plan §11: `users/{uid}/spaceRefs`
  // resuelto a los documentos `spaces/{spaceId}` completos). Ancla a uid,
  // no a spaceId, porque lista TODOS los espacios del usuario.
  spaces: (uid: string) => ["spaces", uid] as const,
  householdMembers: (spaceId: string, uid: string) => ["space", spaceId, "members", uid] as const,
  householdInvites: (spaceId: string, uid: string) => ["space", spaceId, "invites", uid] as const,
  // S-04.4: primera colección que ya vive bajo `spaces/{spaceId}/...`
  // (ADR-0006) — la key se ancla directo a spaceId, sin uid, siguiendo la
  // convención `["space", spaceId, "accounts"]` del plan §11.
  accounts: (spaceId: string) => ["space", spaceId, "accounts"] as const,
  // S-05.5: primer consumidor real de lectura de `spaces/{spaceId}/categories`
  // (ADR-0008 lo dejó pendiente para "cuando exista un consumidor real").
  // Nombre distinto de `categories` (legado, anclado a uid) a propósito: son
  // dos colecciones distintas con formas distintas, no la misma key con otro
  // alcance.
  spaceCategories: (spaceId: string) => ["space", spaceId, "categories"] as const,
  // S-05.5: primer consumidor de lectura de `spaces/{spaceId}/transactions`
  // (S-05.4 dejó el repositorio sin hook). `limitCount` entra en la key
  // porque son consultas distintas (React Query las cachea aparte) — el
  // formulario pide una cota chica para sugerencias recientes, una lista
  // futura (S-05.6) pedirá el historial paginado con su propia key.
  transactions: (spaceId: string, limitCount?: number) =>
    ["space", spaceId, "transactions", limitCount ?? "all"] as const,
  transactionDetail: (spaceId: string, uid: string, transactionId: string) =>
    ["space", spaceId, "transactions", "detail", uid, transactionId] as const,
  // S-05.6: lista paginada real, key propia (no reutiliza `transactions`
  // arriba: ese `limitCount` es una cota simple sin filtros, esto es una
  // consulta filtrada+paginada, forma distinta de cachear). El preset de
  // periodo entra como string (no como Date), igual que accountId/categoryId
  // — evita fechas nuevas por render que romperían la identidad de la key.
  // Ambas siguen bajo el prefijo `["space", spaceId, "transactions"]`, así
  // que `useCreateTransaction`/`useUpdateTransaction` (invalidan ese prefijo
  // completo) también invalidan esta lista.
  transactionsList: (
    spaceId: string,
    filter: { accountId?: string; categoryId?: string; period: string; order?: string },
    pageSize: number
  ) =>
    [
      "space",
      spaceId,
      "transactions",
      "list",
      filter.accountId ?? "all",
      filter.categoryId ?? "all",
      filter.period,
      filter.order ?? "desc",
      pageSize,
    ] as const,
  // S-05.8a: `cutoverFlags/{uid}` (plan §12.3 pasos 6/8) se ancla a uid, no a
  // spaceId — es una decisión de cuenta ("¿este usuario ya está en v2?"), no
  // de espacio.
  cutoverFlag: (uid: string) => ["cutoverFlag", uid] as const,
  // S-06.3: primer consumidor de lectura de `spaces/{spaceId}/bills` y
  // `spaces/{spaceId}/billOccurrences` (S-06.1 dejó los repositorios sin
  // hook). Mismo criterio que `accounts`/`spaceCategories`: ancladas a
  // spaceId, sin uid — ambas colecciones ya nacieron bajo `spaces/{spaceId}`.
  bills: (spaceId: string) => ["space", spaceId, "bills"] as const,
  billOccurrences: (spaceId: string) => ["space", spaceId, "billOccurrences"] as const,
  // U-05.3: reglas de ingreso/gasto recurrente bajo el espacio activo.
  recurringRules: (spaceId: string) => ["space", spaceId, "recurringRules"] as const,
  // S-08.3: presupuestos bajo el espacio activo. Mismo criterio que
  // bills/recurringRules: anclada a spaceId, sin uid, porque la colección
  // ya nace bajo `spaces/{spaceId}/budgets`.
  budgets: (spaceId: string) => ["space", spaceId, "budgets"] as const,
  // S-10.3: metas y su ledger append-only bajo el espacio activo.
  goals: (spaceId: string) => ["space", spaceId, "goals"] as const,
  goalContributions: (spaceId: string) =>
    ["space", spaceId, "goalContributions"] as const,
  // S-07.2: ocurrencias pendientes/confirmadas de las reglas recurrentes.
  recurringOccurrences: (spaceId: string) =>
    ["space", spaceId, "recurringOccurrences"] as const,
  // S-07.3: estado de permiso de notificaciones, a nivel de dispositivo, no
  // de espacio ni de usuario — por eso es una key fija, no una fábrica.
  notificationPermission: ["notificationPermission"] as const,
};
