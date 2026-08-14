import { buildPersonalSpaceBootstrap, UNASSIGNED_ACCOUNT_ID } from "./spaceBootstrap";

describe("buildPersonalSpaceBootstrap", () => {
  const now = new Date("2026-08-14T00:00:00.000Z");

  it("construye espacio + membresía owner + spaceRef + cuenta Sin asignar, mismo shape que ensurePersonalSpace/ensureUnassignedAccount", () => {
    const bootstrap = buildPersonalSpaceBootstrap("space-1", "u1", "Juan Esteban", now);

    expect(bootstrap.spaceDoc).toEqual({
      name: "Personal",
      type: "personal",
      baseCurrency: "COP",
      timezone: "America/Bogota",
      ownerId: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    expect(bootstrap.memberDoc).toEqual({
      role: "owner",
      displayNameSnapshot: "Juan Esteban",
      joinedAt: now,
    });
    expect(bootstrap.spaceRefDoc).toEqual({ role: "owner" });
    expect(bootstrap.accountDoc).toEqual({
      name: "Sin asignar",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 0,
      includeInTotal: true,
      sortOrder: 0,
      createdBy: "u1",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
  });

  it("usa el id de cuenta determinista UNASSIGNED_ACCOUNT_ID, no uno generado", () => {
    expect(UNASSIGNED_ACCOUNT_ID).toBe("unassigned");
  });
});
