import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getAdminApp } from "./migration/adminApp";
import { ensureLegacyUserSpace } from "./migration/ensureLegacyUserSpace";
import { setCutoverFlag } from "./migration/cutoverFlag";

// S-09.4+U-09.2: fixture v2 durable — a diferencia de los scripts de siembra
// temporales que usaron las pruebas en vivo anteriores (S-07.4/U-05.2/
// S-08.3+U-08.1, borrados después de usarlos), este queda commiteado y se
// puede re-correr en cualquier momento contra un emulador limpio para volver
// a tener un usuario v2 completo con el que probar Home/Movimientos/Plan en
// dispositivo real, sin tener que reconstruir la siembra desde cero cada vez
// que "HomeV2 sigue sin evidencia visual" reaparece como pendiente (S-09.2/
// S-09.3/S-09.4 lo documentaron las tres veces).
//
// Reutiliza los mismos bloques ya construidos por las sesiones de migración
// (ensureLegacyUserSpace, setCutoverFlag) en vez de reimplementar el
// bootstrap de espacio/cuenta "Sin asignar"/cutoverFlag. Admin SDK ignora
// `firestore.rules` (motivo de ser de todo `scripts/migration/`, ver
// docs/ENTORNOS.md §6), así que los documentos se escriben directo con la
// forma exacta de cada modelo v2 sin pasar por ningún repositorio cliente.
//
// `adminApp.ts` cae a `GCLOUD_PROJECT ?? "easy-expenses-migration-test"`
// contra el emulador — un projectId de sandbox pensado para los scripts de
// migración, que en modo `singleProjectMode` (firebase.json) el emulador
// trata como un espacio de datos DISTINTO al que usa la app real
// (`EXPO_PUBLIC_PROJECT_ID=easy-expenses-api` en `.env`). Sembrar sin fijar
// `GCLOUD_PROJECT` deja un usuario invisible para la app ("Usuario no
// encontrado" al iniciar sesión pese a que el script reportó éxito — pasó
// en vivo la primera vez que se corrió esto). Por eso este script, a
// diferencia de los demás de `scripts/migration/`, fija su propio default:
// "easy-expenses-api" si `GCLOUD_PROJECT` no viene ya definido.
if (!process.env.GCLOUD_PROJECT) {
  process.env.GCLOUD_PROJECT = "easy-expenses-api";
}

// Uso (contra el emulador, con `npm run emulators` corriendo aparte):
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
//     npm run seed:v2-demo
// Opcional: -- --email=<email> --password=<password> (por defecto los de abajo).
// Idempotente: si el espacio del usuario ya tiene categorías (es decir, esta
// siembra ya corrió), no duplica cuentas/transacciones/obligaciones/
// presupuesto — solo confirma el cutoverFlag. Nunca corre contra staging o
// producción: `getAdminApp()` exige `FIRESTORE_EMULATOR_HOST` o
// `GOOGLE_APPLICATION_CREDENTIALS`, y sembrar datos ficticios fuera del
// emulador no tiene ningún caso de uso legítimo en este proyecto.

const DEFAULT_EMAIL = "v2.demo@easyexpenses.test";
const DEFAULT_PASSWORD = "EasyExpenses2026!";

const parseArg = (name: string): string | undefined =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

const offsetDays = (base: Date, days: number): Date => {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return copy;
};

const offsetMonths = (base: Date, months: number): Date => {
  const copy = new Date(base);
  copy.setMonth(copy.getMonth() - months);
  return copy;
};

// Misma fórmula que `periodKeyInTimeZone` (src/utils/index.ts), reimplementada
// aquí en vez de importada: ese módulo mezcla el helper puro con
// `useNavigation` (React Navigation), que no tiene sentido cargar en un
// script de Node.
const periodKeyInTimeZone = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .slice(0, 7);

const run = async (): Promise<void> => {
  const email = parseArg("email") ?? DEFAULT_EMAIL;
  const password = parseArg("password") ?? DEFAULT_PASSWORD;
  const app = getAdminApp();
  const auth = getAuth(app);
  const db = getFirestore(app);

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    console.log(`Usuario ya existe: ${email} (${uid})`);
  } catch {
    const created = await auth.createUser({
      email,
      password,
      emailVerified: true,
      displayName: "Demo V2",
    });
    uid = created.uid;
    console.log(`Usuario creado: ${email} (${uid})`);
  }

  const spaceId = await ensureLegacyUserSpace(uid);
  console.log(`Espacio personal: ${spaceId}`);

  const accountsCol = db.collection("spaces").doc(spaceId).collection("accounts");
  const categoriesCol = db.collection("spaces").doc(spaceId).collection("categories");
  const transactionsCol = db.collection("spaces").doc(spaceId).collection("transactions");
  const billsCol = db.collection("spaces").doc(spaceId).collection("bills");
  const occurrencesCol = db.collection("spaces").doc(spaceId).collection("billOccurrences");
  const budgetsCol = db.collection("spaces").doc(spaceId).collection("budgets");

  const alreadySeeded = !(await categoriesCol.limit(1).get()).empty;
  if (alreadySeeded) {
    console.log("Ya hay datos de demo en este espacio — no se duplica nada.");
  } else {
    const now = new Date();
    const timezone = "America/Bogota";
    const previousPeriodDate = offsetMonths(now, 1);

    const cashAccountRef = accountsCol.doc();
    const bankAccountRef = accountsCol.doc();
    const salaryCategoryRef = categoriesCol.doc();
    const groceriesCategoryRef = categoriesCol.doc();
    const transportCategoryRef = categoriesCol.doc();
    const funCategoryRef = categoriesCol.doc();
    const housingCategoryRef = categoriesCol.doc();

    const bootstrapBatch = db.batch();
    bootstrapBatch.set(cashAccountRef, {
      name: "Efectivo",
      type: "cash",
      currency: "COP",
      openingBalanceMinor: 500_000,
      includeInTotal: true,
      sortOrder: 1,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(bankAccountRef, {
      name: "Nequi",
      type: "checking",
      currency: "COP",
      openingBalanceMinor: 300_000,
      includeInTotal: true,
      sortOrder: 2,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(salaryCategoryRef, {
      name: "Salario",
      type: "income",
      icon: "work",
      color: "#37CAA0",
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(groceriesCategoryRef, {
      name: "Mercado",
      type: "expense",
      icon: "shopping-cart",
      color: "#FD523B",
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(transportCategoryRef, {
      name: "Transporte",
      type: "expense",
      icon: "directions-car",
      color: "#3BC3FD",
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(funCategoryRef, {
      name: "Entretenimiento",
      type: "expense",
      icon: "movie",
      color: "#7667F9",
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    bootstrapBatch.set(housingCategoryRef, {
      name: "Vivienda",
      type: "expense",
      icon: "home",
      color: "#FDA23B",
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    await bootstrapBatch.commit();

    const transactionsBatch = db.batch();
    const addTransaction = (overrides: Record<string, unknown>) =>
      transactionsBatch.set(transactionsCol.doc(), {
        status: "posted",
        currency: "COP",
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 2,
        ...overrides,
      });

    // Mes actual: exceso real sobre el presupuesto de Mercado (270.000 sobre
    // un límite de 200.000, ver más abajo) + gasto variable para el insight
    // de tendencia.
    addTransaction({
      type: "income",
      amountMinor: 2_000_000,
      occurredAt: now,
      accountId: bankAccountRef.id,
      categoryId: salaryCategoryRef.id,
      payee: "Empleador",
    });
    addTransaction({
      type: "expense",
      amountMinor: 150_000,
      occurredAt: now,
      accountId: cashAccountRef.id,
      categoryId: groceriesCategoryRef.id,
      costNature: "variable",
      payee: "Supermercado",
    });
    addTransaction({
      type: "expense",
      amountMinor: 120_000,
      occurredAt: offsetDays(now, -2),
      accountId: cashAccountRef.id,
      categoryId: groceriesCategoryRef.id,
      costNature: "variable",
      payee: "Tienda de barrio",
    });
    addTransaction({
      type: "expense",
      amountMinor: 80_000,
      occurredAt: offsetDays(now, -1),
      accountId: bankAccountRef.id,
      categoryId: transportCategoryRef.id,
      costNature: "variable",
      payee: "Transporte público",
    });
    addTransaction({
      type: "expense",
      amountMinor: 40_000,
      occurredAt: offsetDays(now, -3),
      accountId: cashAccountRef.id,
      categoryId: funCategoryRef.id,
      costNature: "variable",
      payee: "Cine",
    });

    // Mes anterior: base de comparación para el delta de "Neto" y para el
    // insight de tendencia de gasto variable (60.000 vs. 120.000 actual).
    addTransaction({
      type: "income",
      amountMinor: 1_800_000,
      occurredAt: previousPeriodDate,
      accountId: bankAccountRef.id,
      categoryId: salaryCategoryRef.id,
      payee: "Empleador",
    });
    addTransaction({
      type: "expense",
      amountMinor: 100_000,
      occurredAt: previousPeriodDate,
      accountId: cashAccountRef.id,
      categoryId: groceriesCategoryRef.id,
      costNature: "variable",
      payee: "Supermercado",
    });
    addTransaction({
      type: "expense",
      amountMinor: 60_000,
      occurredAt: previousPeriodDate,
      accountId: bankAccountRef.id,
      categoryId: transportCategoryRef.id,
      costNature: "variable",
      payee: "Transporte público",
    });
    await transactionsBatch.commit();

    // Obligación con una ocurrencia vencida y una próxima (dentro de 7 días)
    // — ejercitan la sección "Obligaciones" y el insight `obligationsDueSoon`.
    const billRef = billsCol.doc();
    const overdueOccurrenceRef = occurrencesCol.doc();
    const upcomingOccurrenceRef = occurrencesCol.doc();
    const billsBatch = db.batch();
    billsBatch.set(billRef, {
      name: "Arriendo",
      defaultAmountMinor: 900_000,
      currency: "COP",
      categoryId: housingCategoryRef.id,
      defaultAccountId: bankAccountRef.id,
      recurrence: null,
      reminderOffsetsDays: [],
      timezone,
      active: true,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    billsBatch.set(overdueOccurrenceRef, {
      billId: billRef.id,
      dueAt: offsetDays(now, -2),
      amountMinor: 900_000,
      status: "scheduled",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    billsBatch.set(upcomingOccurrenceRef, {
      billId: billRef.id,
      dueAt: offsetDays(now, 3),
      amountMinor: 900_000,
      status: "scheduled",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });
    await billsBatch.commit();

    // Presupuesto de categoría (Mercado) por debajo de lo ya gastado este
    // periodo (270.000 > 200.000) — llega "exceeded" a Home/BudgetsList y
    // dispara el insight `budgetPace`.
    await budgetsCol.doc().set({
      periodKey: periodKeyInTimeZone(now, timezone),
      scope: "category",
      categoryId: groceriesCategoryRef.id,
      limitMinor: 200_000,
      currency: "COP",
      repeatsMonthly: false,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
    });

    console.log("Datos de demo sembrados: 2 cuentas, 5 categorías, 8 transacciones, 1 obligación (vencida+próxima), 1 presupuesto excedido.");
  }

  await setCutoverFlag(uid, 2);
  console.log(`cutoverFlags/${uid} -> schemaVersion: 2`);
  console.log("\nListo. Inicia sesión en la app (apuntada al emulador) con:");
  console.log(`  email:    ${email}`);
  console.log(`  password: ${password}`);
};

run().catch((error) => {
  console.error("No se pudo sembrar el usuario demo v2:", error);
  process.exitCode = 1;
});
