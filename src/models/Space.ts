import { CurrencyCode } from "../domain/money";

export type SpaceType = "personal" | "household" | "group";
export type SpaceRole = "owner" | "editor" | "viewer";

export interface Space {
  id: string;
  name: string;
  type: SpaceType;
  baseCurrency: CurrencyCode;
  timezone: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  schemaVersion: 2;
}

export interface SpaceMember {
  uid: string;
  role: SpaceRole;
  displayNameSnapshot: string;
  joinedAt: Date;
  invitedBy?: string;
}

// Índice denormalizado de solo lectura (`users/{uid}/spaceRefs/{spaceId}`,
// plan §10): NO es la membresía autoritativa (esa vive en
// `spaces/{spaceId}/members/{uid}`, ADR-0005) — solo lo mínimo para listar
// los espacios de un usuario sin leer cada `members` por separado.
export interface SpaceRef {
  spaceId: string;
  role: SpaceRole;
}
