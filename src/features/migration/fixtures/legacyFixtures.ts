import { LegacyDataset } from "../legacyDocs";

// Fixtures representativos del esquema legado (S-05.1), incluyendo los
// casos límite que exige la ficha de sesión: montos no enteros, categorías
// sin resolver, pagos con varias categorías, dayOfMonth/endDate
// incompletos y documentos huérfanos. Se reutilizan tal cual desde
// dryRunReport.test.ts (puro) y desde test/migration/dryRun.emulator.test.ts
// (sembrados de verdad contra el emulador vía Admin SDK) para que ambas
// suites verifiquen exactamente el mismo dato.
//
// Deliberadamente sin duplicados de id: Firestore no permite dos documentos
// con el mismo id en una colección, así que ese caso (detección de
// `duplicateId`) solo se prueba con un arreglo ad hoc en el test puro, no
// aquí.
export const ALICE_UID = "alice-uid";
export const BOB_UID = "bob-uid";

const NOW = new Date("2026-08-13T00:00:00Z");

export const legacyCategoryFixtures = [
  {
    id: "cat-alice-salario",
    data: {
      name: "Salario",
      type: "Ingreso",
      icon: "work",
      color: "#37CAA0",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  {
    id: "cat-alice-comida",
    data: {
      name: "Alimentación",
      type: "Gasto",
      icon: "restaurant",
      color: "#FD523B",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Nombre duplicado (mismo usuario y tipo, distinta capitalización) -> needsReview.
  {
    id: "cat-alice-comida-dup",
    data: {
      name: "alimentación",
      type: "Gasto",
      icon: "restaurant",
      color: "#FD523B",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Huérfana: sin userId.
  {
    id: "cat-orphan",
    data: {
      name: "Sin dueño",
      type: "Gasto",
      icon: "help",
      color: "#000000",
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
];

export const legacyTransactionFixtures = [
  // Limpia: categoría real de Alice.
  {
    id: "tx-1",
    data: {
      name: "Pago nómina",
      amount: 2500000,
      date: NOW,
      category: "cat-alice-salario",
      type: "ingreso",
      paymentMethod: "electronic",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Limpia: resuelve por id sintético "default-*" conocido.
  {
    id: "tx-2",
    data: {
      name: "Cine",
      amount: 45000,
      date: NOW,
      category: "default-Gasto-Entretenimiento",
      type: "gasto",
      paymentMethod: "cash",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Monto no entero.
  {
    id: "tx-3",
    data: {
      name: "Café",
      amount: 12500.5,
      date: NOW,
      category: "cat-alice-comida",
      type: "gasto",
      paymentMethod: "cash",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Categoría sin resolver: id desconocido (ni real ni default).
  {
    id: "tx-4",
    data: {
      name: "Misceláneo",
      amount: 10000,
      date: NOW,
      category: "cat-inexistente",
      type: "gasto",
      paymentMethod: "cash",
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Huérfana: sin userId.
  {
    id: "tx-5",
    data: {
      name: "Huérfana",
      amount: 5000,
      date: NOW,
      category: "cat-alice-comida",
      type: "gasto",
      paymentMethod: "cash",
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // "fijo" con recurrencia incompleta: falta dayOfMonth.
  {
    id: "tx-6",
    data: {
      name: "Arriendo",
      amount: 800000,
      date: NOW,
      category: "cat-alice-comida",
      type: "gasto",
      paymentMethod: "electronic",
      localTypeTransaction: "fijo",
      endDate: NOW,
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // "fijo" con recurrencia incompleta: falta endDate.
  {
    id: "tx-7",
    data: {
      name: "Gimnasio",
      amount: 60000,
      date: NOW,
      category: "cat-alice-comida",
      type: "gasto",
      paymentMethod: "electronic",
      localTypeTransaction: "fijo",
      dayOfMonth: 5,
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // "fijo" completo: sin hallazgos.
  {
    id: "tx-8",
    data: {
      name: "Internet",
      amount: 90000,
      date: NOW,
      category: "cat-alice-comida",
      type: "gasto",
      paymentMethod: "electronic",
      localTypeTransaction: "fijo",
      dayOfMonth: 10,
      endDate: NOW,
      userId: ALICE_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Segundo usuario, limpia.
  {
    id: "tx-bob-1",
    data: {
      name: "Freelance",
      amount: 300000,
      date: NOW,
      category: "default-Ingreso-Otros",
      type: "ingreso",
      paymentMethod: "electronic",
      userId: BOB_UID,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
];

export const legacyPaymentFixtures = [
  // Limpio: una sola categoría, resuelve.
  {
    id: "pay-1",
    data: {
      name: "Netflix",
      amount: 32900,
      expirationDate: NOW,
      paymentSources: ["default-Ingreso-Salario"],
      categories: ["cat-alice-comida"],
      alertDaysBefore: 3,
      userId: ALICE_UID,
      isPaid: false,
      paidDate: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Varias categorías -> needsReview.
  {
    id: "pay-2",
    data: {
      name: "Tarjeta de crédito",
      amount: 250000,
      expirationDate: NOW,
      paymentSources: [],
      categories: ["cat-alice-comida", "default-Gasto-Entretenimiento"],
      alertDaysBefore: 5,
      userId: ALICE_UID,
      isPaid: false,
      paidDate: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Sin categoría -> needsReview.
  {
    id: "pay-3",
    data: {
      name: "Sin categoría",
      amount: 15000,
      expirationDate: NOW,
      paymentSources: [],
      categories: [],
      alertDaysBefore: null,
      userId: ALICE_UID,
      isPaid: false,
      paidDate: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Categoría sin resolver.
  {
    id: "pay-4",
    data: {
      name: "Desconocido",
      amount: 20000,
      expirationDate: NOW,
      paymentSources: [],
      categories: ["cat-inexistente"],
      alertDaysBefore: null,
      userId: ALICE_UID,
      isPaid: false,
      paidDate: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Huérfano y con monto no entero a la vez.
  {
    id: "pay-5",
    data: {
      name: "Huérfano",
      amount: 999.99,
      expirationDate: NOW,
      paymentSources: [],
      categories: ["cat-alice-comida"],
      alertDaysBefore: null,
      isPaid: false,
      paidDate: null,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
  // Limpio y ya pagado: ejercita isPaid=true -> BillOccurrence.status="paid"
  // (S-06.2). Reutiliza "cat-alice-comida" (misma categoría real que pay-1)
  // a propósito: no añade ningún hallazgo nuevo a dryRunReport/
  // categoryMigrationPlan, que ya cuentan esa referencia como resuelta.
  {
    id: "pay-6",
    data: {
      name: "Seguro de auto",
      amount: 180000,
      expirationDate: NOW,
      paymentSources: [],
      categories: ["cat-alice-comida"],
      alertDaysBefore: 7,
      userId: ALICE_UID,
      isPaid: true,
      paidDate: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    },
  },
];

export const legacyFixtureDataset: LegacyDataset = {
  transactions: legacyTransactionFixtures,
  payments: legacyPaymentFixtures,
  categories: legacyCategoryFixtures,
};
