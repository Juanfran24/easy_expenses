import {
  buildTransactionMigrationPlan,
  OwnerMigrationContextByOwner,
} from "./transactionMigrationPlan";
import { ALICE_UID, BOB_UID, legacyFixtureDataset } from "./fixtures/legacyFixtures";

// Contexto que S-05.2 habría dejado listo para los fixtures compartidos:
// Alice migró sus 3 categorías reales 1:1 y materializó
// "default-Gasto-Entretenimiento" (no tenía ya una "Entretenimiento" real);
// Bob no tenía ninguna categoría real y materializó "default-Ingreso-Otros".
const SHARED_CONTEXT: OwnerMigrationContextByOwner = new Map([
  [
    ALICE_UID,
    {
      spaceBaseCurrency: "COP",
      spaceTimezone: "America/Bogota",
      categories: [
        { id: "v2-cat-alice-salario", legacyId: "cat-alice-salario", name: "Salario", type: "income" },
        { id: "v2-cat-alice-comida", legacyId: "cat-alice-comida", name: "Alimentación", type: "expense" },
        {
          id: "v2-cat-alice-comida-dup",
          legacyId: "cat-alice-comida-dup",
          name: "alimentación",
          type: "expense",
        },
        {
          id: "v2-cat-alice-entretenimiento",
          legacyId: "default-Gasto-Entretenimiento",
          name: "Entretenimiento",
          type: "expense",
        },
      ],
    },
  ],
  [
    BOB_UID,
    {
      spaceBaseCurrency: "COP",
      spaceTimezone: "America/Bogota",
      categories: [
        { id: "v2-cat-bob-otros", legacyId: "default-Ingreso-Otros", name: "Otros", type: "income" },
      ],
    },
  ],
]);

describe("buildTransactionMigrationPlan", () => {
  const plan = buildTransactionMigrationPlan(legacyFixtureDataset, SHARED_CONTEXT);

  it("reporta 6 candidatos y 3 hallazgos para los fixtures compartidos", () => {
    expect(plan.candidates).toHaveLength(6);
    expect(plan.issues).toHaveLength(3);
  });

  it("migra tx-1 con la categoría real resuelta y amountMinor = amount (COP)", () => {
    expect(plan.candidates).toContainEqual(
      expect.objectContaining({
        ownerUserId: ALICE_UID,
        legacyId: "tx-1",
        type: "income",
        amountMinor: 2500000,
        currency: "COP",
        categoryId: "v2-cat-alice-salario",
        payee: "Pago nómina",
      })
    );
  });

  it("migra tx-2 resolviendo el id sintético default- a la categoría v2 materializada", () => {
    expect(plan.candidates).toContainEqual(
      expect.objectContaining({ legacyId: "tx-2", categoryId: "v2-cat-alice-entretenimiento" })
    );
  });

  it("migra tx-6/tx-7/tx-8 (recurrencia 'fijo', completa o no) con costNature='fixed', sin exigir dayOfMonth/endDate", () => {
    for (const legacyId of ["tx-6", "tx-7", "tx-8"]) {
      expect(plan.candidates).toContainEqual(expect.objectContaining({ legacyId, costNature: "fixed" }));
    }
  });

  it("migra tx-bob-1 en el espacio de Bob, no en el de Alice", () => {
    expect(plan.candidates).toContainEqual(
      expect.objectContaining({ ownerUserId: BOB_UID, legacyId: "tx-bob-1", categoryId: "v2-cat-bob-otros" })
    );
  });

  it("reporta tx-3 (monto no entero) como invalidAmount, sin migrarla", () => {
    expect(plan.candidates.some((c) => c.legacyId === "tx-3")).toBe(false);
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "tx-3", kind: "invalidAmount" })
    );
  });

  it("reporta tx-4 (categoría desconocida) como unresolvedCategory, sin migrarla", () => {
    expect(plan.candidates.some((c) => c.legacyId === "tx-4")).toBe(false);
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "tx-4", kind: "unresolvedCategory" })
    );
  });

  it("reporta tx-5 (sin userId) como orphan, sin migrarla", () => {
    expect(plan.candidates.some((c) => c.legacyId === "tx-5")).toBe(false);
    expect(plan.issues).toContainEqual(expect.objectContaining({ legacyId: "tx-5", kind: "orphan" }));
  });

  it("nunca produce un candidato sin categoryId (invariante §9.1: income/expense la exigen)", () => {
    for (const candidate of plan.candidates) {
      expect(typeof candidate.categoryId).toBe("string");
      expect(candidate.categoryId.length).toBeGreaterThan(0);
    }
  });
});

describe("buildTransactionMigrationPlan — resolución de categoría cuando el default ya estaba cubierto por una real", () => {
  // Caso B: el usuario YA tenía una categoría real "Otros"/income antes de
  // que cualquier transacción referenciara "default-Ingreso-Otros" — S-05.2
  // nunca habría materializado el default (categoryMigrationPlan.ts salta
  // ese caso), así que el índice v2 solo contiene la real, con SU legacyId
  // real, nunca "default-Ingreso-Otros". Debe resolver por nombre+tipo.
  const context: OwnerMigrationContextByOwner = new Map([
    [
      ALICE_UID,
      {
        spaceBaseCurrency: "COP",
        spaceTimezone: "America/Bogota",
        categories: [
          { id: "v2-cat-real-otros", legacyId: "cat-alice-otros-real", name: "Otros", type: "income" },
        ],
      },
    ],
  ]);

  it("resuelve default-Ingreso-Otros contra la categoría real 'Otros' existente, no crea un id nuevo", () => {
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          {
            id: "tx-case-b",
            data: {
              name: "Venta ocasional",
              amount: 50000,
              date: new Date("2026-01-10"),
              category: "default-Ingreso-Otros",
              type: "ingreso",
              userId: ALICE_UID,
            },
          },
        ],
        payments: [],
        categories: [],
      },
      context
    );

    expect(plan.issues).toEqual([]);
    expect(plan.candidates).toEqual([
      expect.objectContaining({ legacyId: "tx-case-b", categoryId: "v2-cat-real-otros" }),
    ]);
  });
});

describe("buildTransactionMigrationPlan — casos límite adicionales", () => {
  it("reporta missingSpace cuando el usuario no tiene entrada en el contexto (sin espacio personal)", () => {
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          {
            id: "tx-sin-espacio",
            data: { userId: "user-sin-espacio", amount: 1000, date: new Date(), type: "gasto", category: "x" },
          },
        ],
        payments: [],
        categories: [],
      },
      new Map()
    );
    expect(plan.candidates).toEqual([]);
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "tx-sin-espacio", kind: "missingSpace" }),
    ]);
  });

  it("reporta invalidType para un type que no es ingreso/gasto", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [ALICE_UID, { spaceBaseCurrency: "COP", spaceTimezone: "America/Bogota", categories: [] }],
    ]);
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          {
            id: "tx-tipo-raro",
            data: { userId: ALICE_UID, amount: 1000, date: new Date(), type: "transferencia", category: "x" },
          },
        ],
        payments: [],
        categories: [],
      },
      context
    );
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "tx-tipo-raro", kind: "invalidType" }),
    ]);
  });

  it("reporta invalidDate cuando date no es una fecha real ni un Timestamp", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [ALICE_UID, { spaceBaseCurrency: "COP", spaceTimezone: "America/Bogota", categories: [] }],
    ]);
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          { id: "tx-fecha-mala", data: { userId: ALICE_UID, amount: 1000, date: "2026-01-01", type: "gasto", category: "x" } },
        ],
        payments: [],
        categories: [],
      },
      context
    );
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "tx-fecha-mala", kind: "invalidDate" }),
    ]);
  });

  it("acepta un Timestamp-like (objeto con toDate()) para date, createdAt y updatedAt", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [
        ALICE_UID,
        {
          spaceBaseCurrency: "COP",
          spaceTimezone: "America/Bogota",
          categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
        },
      ],
    ]);
    const occurredAt = new Date("2026-02-01T12:00:00Z");
    const createdAt = new Date("2026-01-31T09:00:00Z");
    const timestampLike = (date: Date) => ({ toDate: () => date });

    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          {
            id: "tx-timestamp",
            data: {
              userId: ALICE_UID,
              amount: 1000,
              date: timestampLike(occurredAt),
              createdAt: timestampLike(createdAt),
              type: "gasto",
              category: "cat-x",
            },
          },
        ],
        payments: [],
        categories: [{ id: "cat-x", data: { userId: ALICE_UID, name: "X", type: "Gasto", icon: "i", color: "#000" } }],
      },
      context
    );

    expect(plan.candidates).toEqual([
      expect.objectContaining({ occurredAt, createdAt, updatedAt: createdAt }),
    ]);
  });

  it("usa occurredAt como fallback de createdAt/updatedAt cuando el legado no los tiene", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [
        ALICE_UID,
        {
          spaceBaseCurrency: "COP",
          spaceTimezone: "America/Bogota",
          categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
        },
      ],
    ]);
    const occurredAt = new Date("2026-03-05T00:00:00Z");
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          { id: "tx-sin-timestamps", data: { userId: ALICE_UID, amount: 1000, date: occurredAt, type: "gasto", category: "cat-x" } },
        ],
        payments: [],
        categories: [{ id: "cat-x", data: { userId: ALICE_UID, name: "X", type: "Gasto", icon: "i", color: "#000" } }],
      },
      context
    );
    expect(plan.candidates).toEqual([
      expect.objectContaining({ createdAt: occurredAt, updatedAt: occurredAt }),
    ]);
  });

  it("escala amountMinor según el exponente de la moneda del espacio (USD, exponente 2)", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [
        ALICE_UID,
        {
          spaceBaseCurrency: "USD",
          spaceTimezone: "America/Bogota",
          categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
        },
      ],
    ]);
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          { id: "tx-usd", data: { userId: ALICE_UID, amount: 25.5, date: new Date(), type: "gasto", category: "cat-x" } },
        ],
        payments: [],
        categories: [{ id: "cat-x", data: { userId: ALICE_UID, name: "X", type: "Gasto", icon: "i", color: "#000" } }],
      },
      context
    );
    expect(plan.candidates).toEqual([
      expect.objectContaining({ amountMinor: 2550, currency: "USD" }),
    ]);
  });

  it("conserva name→payee, description→note y paymentMethod tal cual", () => {
    const context: OwnerMigrationContextByOwner = new Map([
      [
        ALICE_UID,
        {
          spaceBaseCurrency: "COP",
          spaceTimezone: "America/Bogota",
          categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
        },
      ],
    ]);
    const plan = buildTransactionMigrationPlan(
      {
        transactions: [
          {
            id: "tx-payee-note",
            data: {
              userId: ALICE_UID,
              name: "Mercado",
              description: "Compra semanal",
              amount: 1000,
              date: new Date(),
              type: "gasto",
              category: "cat-x",
              paymentMethod: "electronic",
            },
          },
        ],
        payments: [],
        categories: [{ id: "cat-x", data: { userId: ALICE_UID, name: "X", type: "Gasto", icon: "i", color: "#000" } }],
      },
      context
    );
    expect(plan.candidates).toEqual([
      expect.objectContaining({ payee: "Mercado", note: "Compra semanal", paymentMethod: "electronic" }),
    ]);
  });
});
