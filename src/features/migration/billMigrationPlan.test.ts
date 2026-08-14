import { OwnerMigrationContextByOwner } from "./categoryResolution";
import { buildBillMigrationPlan } from "./billMigrationPlan";
import { ALICE_UID, legacyFixtureDataset } from "./fixtures/legacyFixtures";

// Contexto que S-05.2 habría dejado listo: Alice migró "Alimentación" 1:1.
// Solo Alice tiene pagos en los fixtures compartidos, así que Bob no
// necesita entrada aquí (billMigrationPlan.ts la reportaría como
// missingSpace si tuviera algún pago, pero no tiene ninguno).
const ALICE_CONTEXT: OwnerMigrationContextByOwner = new Map([
  [
    ALICE_UID,
    {
      spaceBaseCurrency: "COP",
      spaceTimezone: "America/Bogota",
      categories: [
        { id: "v2-cat-alice-comida", legacyId: "cat-alice-comida", name: "Alimentación", type: "expense" },
      ],
    },
  ],
]);

describe("buildBillMigrationPlan", () => {
  const plan = buildBillMigrationPlan(legacyFixtureDataset, ALICE_CONTEXT);

  it("reporta 2 candidatos (pay-1, pay-6) y 4 hallazgos (pay-2, pay-3, pay-4, pay-5) para los fixtures compartidos", () => {
    expect(plan.candidates).toHaveLength(2);
    expect(plan.issues).toHaveLength(4);
  });

  it("migra pay-1 como Bill/BillOccurrence 'scheduled' con la categoría real resuelta", () => {
    expect(plan.candidates).toContainEqual(
      expect.objectContaining({
        ownerUserId: ALICE_UID,
        legacyId: "pay-1",
        name: "Netflix",
        amountMinor: 32900,
        currency: "COP",
        categoryId: "v2-cat-alice-comida",
        timezone: "America/Bogota",
        reminderOffsetsDays: [3],
        status: "scheduled",
      })
    );
    const candidate = plan.candidates.find((c) => c.legacyId === "pay-1");
    expect(candidate?.paidAt).toBeUndefined();
  });

  it("migra pay-6 (isPaid=true) como 'paid' con paidAt tomado de paidDate", () => {
    const candidate = plan.candidates.find((c) => c.legacyId === "pay-6");
    expect(candidate).toEqual(
      expect.objectContaining({
        status: "paid",
        amountMinor: 180000,
        reminderOffsetsDays: [7],
      })
    );
    expect(candidate?.paidAt).toBeInstanceOf(Date);
  });

  it("marca pay-2 (varias categorías) y pay-3 (sin categoría) como needsReview, sin candidato", () => {
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "pay-2", kind: "needsReview" })
    );
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "pay-3", kind: "needsReview" })
    );
    expect(plan.candidates.some((c) => c.legacyId === "pay-2")).toBe(false);
    expect(plan.candidates.some((c) => c.legacyId === "pay-3")).toBe(false);
  });

  it("marca pay-4 (categoría irresoluble) como unresolvedCategory, sin candidato", () => {
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "pay-4", kind: "unresolvedCategory" })
    );
    expect(plan.candidates.some((c) => c.legacyId === "pay-4")).toBe(false);
  });

  it("marca pay-5 (sin userId) como orphan", () => {
    expect(plan.issues).toContainEqual(
      expect.objectContaining({ legacyId: "pay-5", kind: "orphan" })
    );
  });
});

describe("buildBillMigrationPlan — casos límite adicionales", () => {
  it("reporta missingSpace cuando el usuario no tiene entrada en el contexto", () => {
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-sin-espacio",
            data: {
              name: "X",
              amount: 1000,
              expirationDate: new Date(),
              categories: ["cat-x"],
              userId: "user-sin-espacio",
              isPaid: false,
            },
          },
        ],
        categories: [],
      },
      new Map()
    );
    expect(plan.candidates).toEqual([]);
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "pay-sin-espacio", kind: "missingSpace" }),
    ]);
  });

  const contextWithCategory: OwnerMigrationContextByOwner = new Map([
    [
      ALICE_UID,
      {
        spaceBaseCurrency: "COP",
        spaceTimezone: "America/Bogota",
        categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
      },
    ],
  ]);
  // "cat-x" tiene que existir también en el índice de categorías LEGADO
  // (dataset.categories), no solo en el contexto v2: resolveV2CategoryId
  // primero resuelve contra el legado (¿es real o default-?) y solo
  // después busca su equivalente v2 — mismo dato que
  // transactionMigrationPlan.test.ts ya usa para el mismo propósito.
  const LEGACY_CAT_X = [
    { id: "cat-x", data: { userId: ALICE_UID, name: "X", type: "Gasto", icon: "i", color: "#000" } },
  ];

  it("reporta invalidDate cuando expirationDate no es una fecha real ni un Timestamp", () => {
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-fecha-mala",
            data: {
              name: "X",
              amount: 1000,
              expirationDate: "2026-01-01",
              categories: ["cat-x"],
              userId: ALICE_UID,
              isPaid: false,
            },
          },
        ],
        categories: [],
      },
      contextWithCategory
    );
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "pay-fecha-mala", kind: "invalidDate" }),
    ]);
  });

  it("reporta invalidAmount cuando amount no convierte a entero seguro en la moneda del espacio", () => {
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-monto-malo",
            data: {
              name: "X",
              amount: "no-numero",
              expirationDate: new Date(),
              categories: ["cat-x"],
              userId: ALICE_UID,
              isPaid: false,
            },
          },
        ],
        categories: [],
      },
      contextWithCategory
    );
    expect(plan.issues).toEqual([
      expect.objectContaining({ legacyId: "pay-monto-malo", kind: "invalidAmount" }),
    ]);
  });

  it("acepta un Timestamp-like (objeto con toDate()) para expirationDate y paidDate", () => {
    const dueAt = new Date("2026-05-01T00:00:00Z");
    const paidAt = new Date("2026-04-20T00:00:00Z");
    const timestampLike = (date: Date) => ({ toDate: () => date });

    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-timestamp",
            data: {
              name: "X",
              amount: 1000,
              expirationDate: timestampLike(dueAt),
              paidDate: timestampLike(paidAt),
              categories: ["cat-x"],
              userId: ALICE_UID,
              isPaid: true,
            },
          },
        ],
        categories: LEGACY_CAT_X,
      },
      contextWithCategory
    );

    expect(plan.candidates).toEqual([
      expect.objectContaining({ dueAt, paidAt, status: "paid" }),
    ]);
  });

  it("reminderOffsetsDays queda vacío cuando alertDaysBefore es null", () => {
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-sin-alerta",
            data: {
              name: "X",
              amount: 1000,
              expirationDate: new Date(),
              categories: ["cat-x"],
              alertDaysBefore: null,
              userId: ALICE_UID,
              isPaid: false,
            },
          },
        ],
        categories: LEGACY_CAT_X,
      },
      contextWithCategory
    );

    expect(plan.candidates).toEqual([
      expect.objectContaining({ reminderOffsetsDays: [] }),
    ]);
  });

  it("escala amountMinor según el exponente de la moneda del espacio (USD, exponente 2)", () => {
    const usdContext: OwnerMigrationContextByOwner = new Map([
      [
        ALICE_UID,
        {
          spaceBaseCurrency: "USD",
          spaceTimezone: "America/Bogota",
          categories: [{ id: "v2-cat", legacyId: "cat-x", name: "X", type: "expense" }],
        },
      ],
    ]);
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-usd",
            data: {
              name: "X",
              amount: 25.5,
              expirationDate: new Date(),
              categories: ["cat-x"],
              userId: ALICE_UID,
              isPaid: false,
            },
          },
        ],
        categories: LEGACY_CAT_X,
      },
      usdContext
    );
    expect(plan.candidates).toEqual([
      expect.objectContaining({ amountMinor: 2550, currency: "USD" }),
    ]);
  });

  it("usa dueAt como fallback de createdAt/updatedAt cuando el legado no los tiene", () => {
    const dueAt = new Date("2026-03-05T00:00:00Z");
    const plan = buildBillMigrationPlan(
      {
        transactions: [],
        payments: [
          {
            id: "pay-sin-timestamps",
            data: {
              name: "X",
              amount: 1000,
              expirationDate: dueAt,
              categories: ["cat-x"],
              userId: ALICE_UID,
              isPaid: false,
            },
          },
        ],
        categories: LEGACY_CAT_X,
      },
      contextWithCategory
    );
    expect(plan.candidates).toEqual([
      expect.objectContaining({ createdAt: dueAt, updatedAt: dueAt }),
    ]);
  });
});
