import { CurrencyCode } from "../../domain/money";
import { UNASSIGNED_ACCOUNT_ID } from "../../models/Account";

export { UNASSIGNED_ACCOUNT_ID };

// S-05.8b: réplica pura del bootstrap que hoy solo corre client-side
// (ensurePersonalSpace + ensureUnassignedAccount, AuthProvider.tsx,
// S-04.3/S-04.4) — necesaria porque producción nunca ha ejecutado ese
// código (la app real sigue en pre-PR-04), así que ningún usuario legado
// tiene `spaces/{spaceId}` todavía. Sin dispositivo del que leer la zona
// horaria (a diferencia del cliente, que usa
// Intl.DateTimeFormat().resolvedOptions().timeZone), se usa directamente el
// mismo fallback que ya tenía el cliente para ese caso
// (spacesRepository.ts#FALLBACK_TIMEZONE).
export const DEFAULT_LEGACY_SPACE_CURRENCY: CurrencyCode = "COP";
export const DEFAULT_LEGACY_SPACE_TIMEZONE = "America/Bogota";

export interface PersonalSpaceBootstrap {
  spaceId: string;
  spaceDoc: Record<string, unknown>;
  memberDoc: Record<string, unknown>;
  spaceRefDoc: Record<string, unknown>;
  accountDoc: Record<string, unknown>;
}

// Puro (sin Firestore) para poder probarlo sin emulador — el orquestador
// Admin SDK (scripts/migration/ensureLegacyUserSpace.ts) solo decide EL id
// del espacio (doc() nuevo) y el displayName (de Firebase Auth), y delega
// la forma exacta de cada documento aquí.
export const buildPersonalSpaceBootstrap = (
  spaceId: string,
  uid: string,
  displayName: string,
  now: Date
): PersonalSpaceBootstrap => ({
  spaceId,
  spaceDoc: {
    name: "Personal",
    type: "personal",
    baseCurrency: DEFAULT_LEGACY_SPACE_CURRENCY,
    timezone: DEFAULT_LEGACY_SPACE_TIMEZONE,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
  },
  memberDoc: {
    role: "owner",
    displayNameSnapshot: displayName,
    joinedAt: now,
  },
  spaceRefDoc: { role: "owner" },
  // ADR-0004: "cada espacio recibe automáticamente una cuenta 'Sin asignar'
  // al crearse" — mismo shape que ensureUnassignedAccount
  // (accountsRepository.ts), doc id determinista (UNASSIGNED_ACCOUNT_ID).
  accountDoc: {
    name: "Sin asignar",
    type: "cash",
    currency: DEFAULT_LEGACY_SPACE_CURRENCY,
    openingBalanceMinor: 0,
    includeInTotal: true,
    sortOrder: 0,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
  },
});
