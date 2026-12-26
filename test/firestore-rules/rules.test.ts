// S-03.2: pruebas de Firestore Security Rules contra el Firebase Emulator
// Suite. Corren vía `npm run test:rules` (scripts/test-rules.js), que
// levanta el emulador con `firebase emulators:exec` — no se ejecutan como
// parte de `npm run test:ci` (ver jest.rules.config.js).
//
// Cubren, por cada colección real del esquema actual (transactions,
// categories, payments): que un usuario NO autenticado no puede leer ni
// escribir nada; que el dueño puede crear/leer/actualizar/borrar sus propios
// documentos; que OTRO usuario autenticado no puede leer, actualizar ni
// borrar los documentos del primero aunque conozca el id; que los campos
// inmutables (userId, createdAt, y en categories también type) no se
// pueden modificar en un update; que los tipos/formas inválidas y los
// montos no positivos se rechazan en creación; y que las queries reales que
// la app ejecuta (src/services/*.ts) pasan las reglas en el emulador.
import * as fs from "node:fs";
import * as path from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

const PROJECT_ID = "easy-expenses-rules-test";
const ALICE = "alice-uid";
const BOB = "bob-uid";

const [emulatorHost, emulatorPortRaw] = (
  process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"
).split(":");
const emulatorPort = Number(emulatorPortRaw);

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(
        path.resolve(__dirname, "../../firestore.rules"),
        "utf8"
      ),
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

afterEach(async () => {
  await testEnv.clearFirestore();
});

const aliceDb = () => testEnv.authenticatedContext(ALICE).firestore();
const bobDb = () => testEnv.authenticatedContext(BOB).firestore();
const anonDb = () => testEnv.unauthenticatedContext().firestore();

const seedAsOwner = async (
  collectionName: string,
  id: string,
  data: Record<string, unknown>
) =>
  testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), collectionName, id), data);
  });

// ---- S-04.6: fixtures del modelo v2 (spaces/members/accounts/spaceRefs) --
const NOW = new Date("2026-08-13T00:00:00Z");

const spaceDoc = (overrides: Record<string, unknown> = {}) => ({
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const memberDoc = (overrides: Record<string, unknown> = {}) => ({
  role: "owner",
  displayNameSnapshot: "Alice",
  joinedAt: NOW,
  ...overrides,
});

const spaceRefDoc = (overrides: Record<string, unknown> = {}) => ({
  role: "owner",
  ...overrides,
});

const accountDoc = (overrides: Record<string, unknown> = {}) => ({
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

// ---- S-06.1: fixtures de bills/billOccurrences (plan §9/§8.3) -------------
const billDoc = (overrides: Record<string, unknown> = {}) => ({
  name: "Arriendo",
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-1",
  recurrence: null,
  reminderOffsetsDays: [7, 3, 1],
  timezone: "America/Bogota",
  active: true,
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const billOccurrenceDoc = (overrides: Record<string, unknown> = {}) => ({
  billId: "bill-1",
  dueAt: NOW,
  amountMinor: 1_500_000,
  status: "scheduled",
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

// ---- S-07.1: fixtures de recurringRules/recurringOccurrences (plan §8.4/§9) --
const recurringRuleDoc = (overrides: Record<string, unknown> = {}) => ({
  type: "expense",
  amountMinor: 50_000,
  currency: "COP",
  categoryId: "cat-1",
  accountId: "acc-1",
  recurrence: {
    frequency: "monthly",
    interval: 1,
    dayOfMonth: 5,
    startsAt: NOW,
    endsAt: null,
    count: null,
  },
  timezone: "America/Bogota",
  active: true,
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const budgetDoc = (overrides: Record<string, unknown> = {}) => ({
  periodKey: "2026-08",
  scope: "total",
  limitMinor: 500_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const goalDoc = (overrides: Record<string, unknown> = {}) => ({
  name: "Viaje",
  targetAmountMinor: 5_000_000,
  currency: "COP",
  targetDate: null,
  icon: "flight",
  color: "#37CAA0",
  status: "active",
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const goalContributionDoc = (overrides: Record<string, unknown> = {}) => ({
  goalId: "goal-1",
  amountMinor: 100_000,
  currency: "COP",
  source: "manual",
  occurredAt: NOW,
  createdBy: ALICE,
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

const recurringOccurrenceDoc = (overrides: Record<string, unknown> = {}) => ({
  ruleId: "rule-1",
  occurredAt: NOW,
  amountMinor: 50_000,
  status: "pending",
  createdAt: NOW,
  updatedAt: NOW,
  schemaVersion: 2,
  ...overrides,
});

// Replica, con reglas desactivadas, el resultado del batch real de
// `ensurePersonalSpace` (spacesRepository.ts): espacio + membresía owner +
// spaceRef, para pruebas que parten de "el espacio ya existe".
const seedSpaceWithOwner = async (spaceId: string, ownerUid: string = ALICE) =>
  testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "spaces", spaceId), spaceDoc({ ownerId: ownerUid }));
    await setDoc(
      doc(db, "spaces", spaceId, "members", ownerUid),
      memberDoc({ displayNameSnapshot: ownerUid })
    );
    await setDoc(doc(db, "users", ownerUid, "spaceRefs", spaceId), spaceRefDoc());
  });

// Simula un miembro editor/viewer añadido por una invitación (PR-11, todavía
// sin backend real) directamente con reglas desactivadas, para poder probar
// hoy la matriz de roles completa del plan §10.1 sobre accounts.
const addMember = async (spaceId: string, uid: string, role: "editor" | "viewer") =>
  testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), "spaces", spaceId, "members", uid),
      memberDoc({ role, displayNameSnapshot: uid })
    );
  });

describe("transactions", () => {
  const validDoc = (overrides: Record<string, unknown> = {}) => ({
    name: "Mercado",
    amount: 50000,
    date: new Date("2026-08-01T00:00:00Z"),
    category: "cat-1",
    type: "gasto",
    paymentMethod: "cash",
    userId: ALICE,
    endDate: null,
    dayOfMonth: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  test("un usuario no autenticado no puede leer ni escribir", async () => {
    await seedAsOwner("transactions", "tx-1", validDoc());
    await assertFails(getDoc(doc(anonDb(), "transactions", "tx-1")));
    await assertFails(setDoc(doc(anonDb(), "transactions", "tx-2"), validDoc()));
  });

  test("el dueño puede crear, leer, actualizar y borrar su transacción", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), "transactions", "tx-1"), validDoc()));
    await assertSucceeds(getDoc(doc(aliceDb(), "transactions", "tx-1")));
    await assertSucceeds(
      updateDoc(doc(aliceDb(), "transactions", "tx-1"), {
        amount: 60000,
        updatedAt: new Date(),
      })
    );
    await assertSucceeds(deleteDoc(doc(aliceDb(), "transactions", "tx-1")));
  });

  test("otro usuario no puede leer, actualizar ni borrar aunque conozca el id", async () => {
    await seedAsOwner("transactions", "tx-1", validDoc());
    await assertFails(getDoc(doc(bobDb(), "transactions", "tx-1")));
    await assertFails(
      updateDoc(doc(bobDb(), "transactions", "tx-1"), {
        amount: 1,
        updatedAt: new Date(),
      })
    );
    await assertFails(deleteDoc(doc(bobDb(), "transactions", "tx-1")));
  });

  test("no se puede crear una transacción a nombre de otro usuario", async () => {
    await assertFails(
      setDoc(doc(aliceDb(), "transactions", "tx-1"), validDoc({ userId: BOB }))
    );
  });

  test.each([
    ["falta un campo requerido (paymentMethod)", (() => {
      const { paymentMethod: _paymentMethod, ...rest } = validDoc();
      return rest;
    })()],
    ["amount no es positivo", validDoc({ amount: 0 })],
    ["amount es un string", validDoc({ amount: "50000" })],
    ["type fuera del enum", validDoc({ type: "ahorro" })],
    ["trae un campo no permitido", validDoc({ notes: "extra" })],
  ])("rechaza creación inválida: %s", async (_label, invalidDoc) => {
    await assertFails(setDoc(doc(aliceDb(), "transactions", "tx-bad"), invalidDoc));
  });

  test("el dueño no puede cambiar userId ni createdAt al actualizar", async () => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    await seedAsOwner("transactions", "tx-1", validDoc({ createdAt }));
    await assertFails(
      updateDoc(doc(aliceDb(), "transactions", "tx-1"), { userId: BOB })
    );
    await assertFails(
      updateDoc(doc(aliceDb(), "transactions", "tx-1"), {
        createdAt: new Date(),
      })
    );
  });

  test("la query real de getUserTransactions pasa las reglas y no filtra datos ajenos", async () => {
    await seedAsOwner("transactions", "alice-1", validDoc({ date: new Date("2026-08-01") }));
    await seedAsOwner("transactions", "alice-2", validDoc({ date: new Date("2026-08-02") }));
    await seedAsOwner("transactions", "bob-1", validDoc({ userId: BOB }));

    const q = query(
      collection(aliceDb(), "transactions"),
      where("userId", "==", ALICE),
      orderBy("date", "desc")
    );
    const snapshot = await assertSucceeds(getDocs(q));
    expect(snapshot.docs.map((d) => d.id).sort()).toEqual(["alice-1", "alice-2"]);
  });

  test("una lectura de toda la colección sin filtrar por dueño se rechaza", async () => {
    await seedAsOwner("transactions", "alice-1", validDoc());
    await assertFails(getDocs(collection(aliceDb(), "transactions")));
  });
});

describe("categories", () => {
  const validDoc = (overrides: Record<string, unknown> = {}) => ({
    name: "Comida",
    type: "Gasto",
    icon: "restaurant",
    color: "#FF0000",
    userId: ALICE,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  test("el dueño puede crear, leer, actualizar y borrar su categoría", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), "categories", "cat-1"), validDoc()));
    await assertSucceeds(getDoc(doc(aliceDb(), "categories", "cat-1")));
    await assertSucceeds(
      updateDoc(doc(aliceDb(), "categories", "cat-1"), {
        color: "#00FF00",
        updatedAt: new Date(),
      })
    );
    await assertSucceeds(deleteDoc(doc(aliceDb(), "categories", "cat-1")));
  });

  test("otro usuario no puede leer, actualizar ni borrar aunque conozca el id", async () => {
    await seedAsOwner("categories", "cat-1", validDoc());
    await assertFails(getDoc(doc(bobDb(), "categories", "cat-1")));
    await assertFails(
      updateDoc(doc(bobDb(), "categories", "cat-1"), { color: "#000000" })
    );
    await assertFails(deleteDoc(doc(bobDb(), "categories", "cat-1")));
  });

  test.each([
    ["type fuera del enum", validDoc({ type: "Ambos" })],
    ["name vacío", validDoc({ name: "" })],
    ["trae un campo no permitido", validDoc({ emoji: "🍔" })],
  ])("rechaza creación inválida: %s", async (_label, invalidDoc) => {
    await assertFails(setDoc(doc(aliceDb(), "categories", "cat-bad"), invalidDoc));
  });

  test("el dueño no puede cambiar type ni userId al actualizar (solo name/icon/color/archivedAt)", async () => {
    await seedAsOwner("categories", "cat-1", validDoc());
    await assertFails(
      updateDoc(doc(aliceDb(), "categories", "cat-1"), { type: "Ingreso" })
    );
    await assertFails(
      updateDoc(doc(aliceDb(), "categories", "cat-1"), { userId: BOB })
    );
    await assertSucceeds(
      updateDoc(doc(aliceDb(), "categories", "cat-1"), {
        archivedAt: new Date(),
        updatedAt: new Date(),
      })
    );
  });

  test("la query real de getUserCategories pasa las reglas y no filtra datos ajenos", async () => {
    await seedAsOwner("categories", "alice-1", validDoc({ name: "Comida" }));
    await seedAsOwner("categories", "alice-2", validDoc({ name: "Transporte" }));
    await seedAsOwner("categories", "bob-1", validDoc({ userId: BOB }));

    const q = query(
      collection(aliceDb(), "categories"),
      where("userId", "==", ALICE),
      orderBy("name", "asc")
    );
    const snapshot = await assertSucceeds(getDocs(q));
    expect(snapshot.docs.map((d) => d.id).sort()).toEqual(["alice-1", "alice-2"]);
  });
});

describe("payments", () => {
  const validDoc = (overrides: Record<string, unknown> = {}) => ({
    name: "Arriendo",
    amount: 1200000,
    expirationDate: new Date("2026-09-05T00:00:00Z"),
    paymentSources: ["cash"],
    categories: ["cat-1"],
    alertDaysBefore: 3,
    userId: ALICE,
    isPaid: false,
    paidDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  test("el dueño puede crear, leer, actualizar y borrar su pago", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), "payments", "pay-1"), validDoc()));
    await assertSucceeds(getDoc(doc(aliceDb(), "payments", "pay-1")));
    await assertSucceeds(
      updateDoc(doc(aliceDb(), "payments", "pay-1"), {
        isPaid: true,
        paidDate: new Date(),
        updatedAt: new Date(),
      })
    );
    await assertSucceeds(deleteDoc(doc(aliceDb(), "payments", "pay-1")));
  });

  test("otro usuario no puede leer, actualizar ni borrar aunque conozca el id", async () => {
    await seedAsOwner("payments", "pay-1", validDoc());
    await assertFails(getDoc(doc(bobDb(), "payments", "pay-1")));
    await assertFails(
      updateDoc(doc(bobDb(), "payments", "pay-1"), { isPaid: true })
    );
    await assertFails(deleteDoc(doc(bobDb(), "payments", "pay-1")));
  });

  test.each([
    ["amount no es positivo", validDoc({ amount: -1 })],
    ["paymentSources no es una lista", validDoc({ paymentSources: "cash" })],
    ["isPaid no es booleano", validDoc({ isPaid: "no" })],
    ["trae un campo no permitido", validDoc({ notes: "extra" })],
  ])("rechaza creación inválida: %s", async (_label, invalidDoc) => {
    await assertFails(setDoc(doc(aliceDb(), "payments", "pay-bad"), invalidDoc));
  });

  test("el dueño no puede cambiar userId ni createdAt al actualizar", async () => {
    await seedAsOwner("payments", "pay-1", validDoc());
    await assertFails(
      updateDoc(doc(aliceDb(), "payments", "pay-1"), { userId: BOB })
    );
    await assertFails(
      updateDoc(doc(aliceDb(), "payments", "pay-1"), { createdAt: new Date() })
    );
  });

  test("la query real de getUserPayments pasa las reglas y no filtra datos ajenos", async () => {
    await seedAsOwner(
      "payments",
      "alice-1",
      validDoc({ expirationDate: new Date("2026-09-01") })
    );
    await seedAsOwner(
      "payments",
      "alice-2",
      validDoc({ expirationDate: new Date("2026-09-10") })
    );
    await seedAsOwner("payments", "bob-1", validDoc({ userId: BOB }));

    const q = query(
      collection(aliceDb(), "payments"),
      where("userId", "==", ALICE),
      orderBy("expirationDate", "asc")
    );
    const snapshot = await assertSucceeds(getDocs(q));
    expect(snapshot.docs.map((d) => d.id).sort()).toEqual(["alice-1", "alice-2"]);
  });
});

describe("spaces", () => {
  test("un usuario no autenticado no puede leer ni escribir", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(getDoc(doc(anonDb(), "spaces", "space-1")));
    await assertFails(
      setDoc(doc(anonDb(), "spaces", "space-2"), spaceDoc({ ownerId: "anon" }))
    );
  });

  test("bootstrap real: un usuario crea su espacio personal, su membresía owner y su spaceRef en un solo batch", async () => {
    const db = aliceDb();
    const batch = writeBatch(db);
    batch.set(doc(db, "spaces", "space-1"), spaceDoc());
    batch.set(doc(db, "spaces", "space-1", "members", ALICE), memberDoc());
    batch.set(doc(db, "users", ALICE, "spaceRefs", "space-1"), spaceRefDoc());

    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(aliceDb(), "spaces", "space-1")));
  });

  test("el dueño puede leer su espacio; un no miembro no puede aunque conozca el id", async () => {
    await seedSpaceWithOwner("space-1");
    await assertSucceeds(getDoc(doc(aliceDb(), "spaces", "space-1")));
    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1")));
  });

  test("un espacio no se puede editar ni borrar (ADR-0005: baseCurrency/timezone inmutables, sin flujo de edición todavía)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      updateDoc(doc(aliceDb(), "spaces", "space-1"), { name: "Otro nombre" })
    );
    await assertFails(deleteDoc(doc(aliceDb(), "spaces", "space-1")));
  });

  test.each([
    ["ownerId distinto del usuario autenticado", spaceDoc({ ownerId: BOB })],
    ["type fuera del enum", spaceDoc({ type: "empresa" })],
    ["baseCurrency no soportada", spaceDoc({ baseCurrency: "ARS" })],
    ["falta un campo requerido (timezone)", (() => {
      const { timezone: _timezone, ...rest } = spaceDoc();
      return rest;
    })()],
    ["trae un campo no permitido", spaceDoc({ extra: true })],
  ])("rechaza creación de espacio inválida: %s", async (_label, invalidDoc) => {
    await assertFails(setDoc(doc(aliceDb(), "spaces", "space-bad"), invalidDoc));
  });
});

describe("spaces/{spaceId}/members", () => {
  test("un propietario nuevo no puede atribuir su membresía a una cuenta en borrado", async () => {
    await seedAsOwner("accountDeletions", BOB, { stage: "pending", lastScrubbedHouseholdId: "space-z" });
    const db = aliceDb();
    const batch = writeBatch(db);
    batch.set(doc(db, "spaces", "space-before-cursor"), spaceDoc({ type: "household" }));
    batch.set(doc(db, "spaces", "space-before-cursor", "members", ALICE), memberDoc({ invitedBy: BOB }));
    await assertFails(batch.commit());
  });

  test("un no miembro no puede leer la lista de miembros", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "members", ALICE)));
  });

  test("un usuario no puede auto-otorgarse el rol owner de un espacio ajeno ya existente", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "members", BOB),
        memberDoc({ displayNameSnapshot: "Bob" })
      )
    );
  });

  test("nadie puede actualizar ni borrar un documento de miembro (roles y bajas son PR-11)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      updateDoc(doc(aliceDb(), "spaces", "space-1", "members", ALICE), { role: "editor" })
    );
    await assertFails(deleteDoc(doc(aliceDb(), "spaces", "space-1", "members", ALICE)));
  });
});

describe("spaces/{spaceId}/accounts", () => {
  test("el owner puede crear, leer y actualizar una cuenta; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "accounts", "acc-1");

    await assertSucceeds(setDoc(ref, accountDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { archivedAt: new Date(), updatedAt: new Date() })
    );
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar cuentas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "accounts", "acc-1");

    await assertSucceeds(setDoc(ref, accountDoc({ createdBy: BOB })));
    await assertSucceeds(updateDoc(ref, { sortOrder: 1, updatedAt: new Date() }));
  });

  test("un viewer puede leer cuentas pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/accounts", "acc-1", accountDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "accounts", "acc-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "accounts", "acc-2"), accountDoc({ createdBy: BOB }))
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "accounts", "acc-1"), {
        sortOrder: 1,
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir cuentas", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/accounts", "acc-1", accountDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "accounts", "acc-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "accounts", "acc-2"), accountDoc({ createdBy: BOB }))
    );
  });

  test("no se puede crear una cuenta a nombre de otro usuario (createdBy distinto del autenticado)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "accounts", "acc-1"),
        accountDoc({ createdBy: BOB })
      )
    );
  });

  test.each([
    ["type fuera del enum", accountDoc({ type: "credit" })],
    ["moneda no soportada", accountDoc({ currency: "ARS" })],
    ["openingBalanceMinor negativo", accountDoc({ openingBalanceMinor: -1 })],
    ["openingBalanceMinor no entero", accountDoc({ openingBalanceMinor: 10.5 })],
    ["sortOrder no entero", accountDoc({ sortOrder: 1.5 })],
    ["trae un campo no permitido", accountDoc({ notes: "extra" })],
  ])("rechaza creación de cuenta inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "accounts", "acc-bad"), invalidDoc)
    );
  });

  test("el owner no puede cambiar type, currency, createdBy ni createdAt al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/accounts", "acc-1", accountDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "accounts", "acc-1");

    await assertFails(updateDoc(ref, { type: "cash" }));
    await assertFails(updateDoc(ref, { currency: "USD" }));
    await assertFails(updateDoc(ref, { createdBy: BOB }));
    await assertFails(updateDoc(ref, { createdAt: new Date() }));
  });
});

// S-05.8a: cierra la deuda arrastrada desde S-05.2/S-05.4/S-05.5
// ("spaces/{spaceId}/categories sigue sin reglas propias, deny-by-default
// bloquea cualquier lectura real"). Mismo patrón que "spaces/{spaceId}/
// accounts" arriba.
describe("spaces/{spaceId}/categories", () => {
  const spaceCategoryDoc = (overrides: Record<string, unknown> = {}) => ({
    name: "Comida",
    type: "expense",
    icon: "restaurant",
    color: "#FF0000",
    createdBy: ALICE,
    createdAt: NOW,
    updatedAt: NOW,
    schemaVersion: 2,
    ...overrides,
  });

  test("el owner puede crear, leer y actualizar una categoría; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "categories", "cat-1");

    await assertSucceeds(setDoc(ref, spaceCategoryDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { color: "#00FF00", updatedAt: new Date() })
    );
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar categorías", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "categories", "cat-1");

    await assertSucceeds(setDoc(ref, spaceCategoryDoc({ createdBy: BOB })));
    await assertSucceeds(updateDoc(ref, { name: "Transporte", updatedAt: new Date() }));
  });

  test("un viewer puede leer categorías pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/categories", "cat-1", spaceCategoryDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "categories", "cat-1")));
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "categories", "cat-2"),
        spaceCategoryDoc({ createdBy: BOB })
      )
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "categories", "cat-1"), {
        name: "Otra",
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir categorías", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/categories", "cat-1", spaceCategoryDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "categories", "cat-1")));
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "categories", "cat-2"),
        spaceCategoryDoc({ createdBy: BOB })
      )
    );
  });

  test("no se puede crear una categoría a nombre de otro usuario (createdBy distinto del autenticado)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "categories", "cat-1"),
        spaceCategoryDoc({ createdBy: BOB })
      )
    );
  });

  test.each([
    ["type fuera del enum (no usa Ingreso/Gasto v1)", spaceCategoryDoc({ type: "Gasto" })],
    ["name vacío", spaceCategoryDoc({ name: "" })],
    ["trae un campo no permitido", spaceCategoryDoc({ emoji: "🍔" })],
  ])("rechaza creación de categoría inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "categories", "cat-bad"), invalidDoc)
    );
  });

  test("el owner no puede cambiar type, createdBy ni createdAt al actualizar (solo name/icon/color/archivedAt)", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/categories", "cat-1", spaceCategoryDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "categories", "cat-1");

    await assertFails(updateDoc(ref, { type: "income" }));
    await assertFails(updateDoc(ref, { createdBy: BOB }));
    await assertFails(updateDoc(ref, { createdAt: new Date() }));
    await assertSucceeds(updateDoc(ref, { archivedAt: new Date(), updatedAt: new Date() }));
  });
});

// S-05.8a: cierra la deuda arrastrada desde S-05.4/S-05.5/S-05.6/S-05.7
// ("spaces/{spaceId}/transactions sigue sin reglas propias").
describe("spaces/{spaceId}/transactions", () => {
  const financeTransactionDoc = (overrides: Record<string, unknown> = {}) => ({
    type: "expense",
    status: "posted",
    amountMinor: 50000,
    currency: "COP",
    occurredAt: NOW,
    accountId: "acc-1",
    categoryId: "cat-1",
    createdBy: ALICE,
    updatedBy: ALICE,
    createdAt: NOW,
    updatedAt: serverTimestamp(),
    schemaVersion: 2,
    ...overrides,
  });

  test("el owner puede crear, leer y actualizar una transacción; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1");

    await assertSucceeds(setDoc(ref, financeTransactionDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { amountMinor: 60000, updatedBy: ALICE, updatedAt: serverTimestamp() })
    );
    await assertFails(deleteDoc(ref));
  });

  // De esta hora depende pedir solo lo cambiado desde la última vez: un reloj atrasado perdería cambios.
  test("solo se acepta la hora del servidor como última modificación", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());
    const saved = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1");
    const created = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-2");

    for (const updatedAt of [new Date(), NOW, new Date(Date.now() + 3_600_000), null, "hoy"]) {
      await assertFails(setDoc(created, financeTransactionDoc({ updatedAt })));
      await assertFails(updateDoc(saved, { amountMinor: 60000, updatedAt }));
    }
    await assertFails(updateDoc(saved, { amountMinor: 60000 }));
    await assertFails(updateDoc(saved, { amountMinor: 60000, updatedAt: deleteField() }));

    await assertSucceeds(setDoc(created, financeTransactionDoc()));
    await assertSucceeds(updateDoc(saved, { amountMinor: 60000, updatedAt: serverTimestamp() }));
  });

  test("un editor puede crear y actualizar transacciones", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "transactions", "tx-1");

    await assertSucceeds(
      setDoc(ref, financeTransactionDoc({ createdBy: BOB, updatedBy: BOB }))
    );
    await assertSucceeds(
      updateDoc(ref, { amountMinor: 1000, updatedBy: BOB, updatedAt: serverTimestamp() })
    );
  });

  test("un viewer puede leer transacciones pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "transactions", "tx-1")));
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "transactions", "tx-2"),
        financeTransactionDoc({ createdBy: BOB, updatedBy: BOB })
      )
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "transactions", "tx-1"), {
        amountMinor: 1,
        updatedBy: BOB,
        updatedAt: serverTimestamp(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir transacciones", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "transactions", "tx-1")));
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "transactions", "tx-2"),
        financeTransactionDoc({ createdBy: BOB, updatedBy: BOB })
      )
    );
  });

  test("no se puede crear una transacción a nombre de otro usuario (createdBy/updatedBy distinto del autenticado)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1"),
        financeTransactionDoc({ createdBy: BOB })
      )
    );
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "transactions", "tx-2"),
        financeTransactionDoc({ updatedBy: BOB })
      )
    );
  });

  test.each([
    ["amountMinor no positivo", financeTransactionDoc({ amountMinor: 0 })],
    ["amountMinor no entero", financeTransactionDoc({ amountMinor: 10.5 })],
    ["currency no soportada", financeTransactionDoc({ currency: "ARS" })],
    ["type fuera del enum", financeTransactionDoc({ type: "ahorro" })],
    ["status fuera del enum", financeTransactionDoc({ status: "draft" })],
    ["trae un campo no permitido", financeTransactionDoc({ notes: "extra" })],
  ])("rechaza creación de transacción inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "transactions", "tx-bad"), invalidDoc)
    );
  });

  test("el owner no puede cambiar createdBy, createdAt ni schemaVersion al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1");

    await assertFails(updateDoc(ref, { createdBy: BOB, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { createdAt: new Date(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { schemaVersion: 1, updatedAt: serverTimestamp() }));
  });

  test("una transacción pendiente puede publicarse o anularse, pero una anulada es terminal", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner(
      "spaces/space-1/transactions",
      "tx-pending",
      financeTransactionDoc({ status: "pending" })
    );
    const ref = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-pending");

    await assertSucceeds(
      updateDoc(ref, { status: "posted", updatedBy: ALICE, updatedAt: serverTimestamp() })
    );
    await assertSucceeds(
      updateDoc(ref, { status: "void", updatedBy: ALICE, updatedAt: serverTimestamp() })
    );
    await assertFails(
      updateDoc(ref, { status: "posted", updatedBy: ALICE, updatedAt: serverTimestamp() })
    );
  });

  test("una transferencia puede soltar accountId/categoryId y tomar cuentas de origen/destino (deleteField)", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1");

    await assertSucceeds(
      updateDoc(ref, {
        type: "transfer",
        accountId: deleteField(),
        categoryId: deleteField(),
        sourceAccountId: "acc-1",
        destinationAccountId: "acc-2",
        updatedBy: ALICE,
        updatedAt: serverTimestamp(),
      })
    );
  });

  test.each(["payee", "note"])("%s se puede borrar, pero no dejar en null ni con otro tipo; un viewer no puede", async (field) => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc({ [field]: "Texto" }));
    const ref = doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1");
    const meta = { updatedBy: ALICE, updatedAt: serverTimestamp() };

    await assertFails(updateDoc(ref, { [field]: null, ...meta }));
    await assertFails(updateDoc(ref, { [field]: 7, ...meta }));
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "transactions", "tx-1"), {
        [field]: deleteField(), updatedBy: BOB, updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(updateDoc(ref, { [field]: deleteField(), ...meta }));
    expect((await getDoc(ref)).data()).not.toHaveProperty(field);
  });

  test.each(["amountMinor", "occurredAt", "status"])("%s no se puede borrar", async (field) => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/transactions", "tx-1", financeTransactionDoc());
    await assertFails(
      updateDoc(doc(aliceDb(), "spaces", "space-1", "transactions", "tx-1"), {
        [field]: deleteField(), updatedBy: ALICE, updatedAt: serverTimestamp(),
      })
    );
  });
});

// S-06.1 (plan §9/§8.3, PR-06): el modelo v2 de obligaciones nace protegido.
describe("spaces/{spaceId}/bills", () => {
  test("el owner puede crear, leer y actualizar una obligación; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "bills", "bill-1");

    await assertSucceeds(setDoc(ref, billDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { active: false, updatedAt: new Date() })
    );
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar obligaciones", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "bills", "bill-1");

    await assertSucceeds(setDoc(ref, billDoc({ createdBy: BOB })));
    await assertSucceeds(
      updateDoc(ref, { defaultAmountMinor: 200000, updatedAt: new Date() })
    );
  });

  test("un viewer puede leer obligaciones pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/bills", "bill-1", billDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-2"), billDoc({ createdBy: BOB }))
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-1"), {
        active: false,
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir obligaciones", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/bills", "bill-1", billDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-2"), billDoc({ createdBy: BOB }))
    );
  });

  test("no se puede crear una obligación a nombre de otro usuario (createdBy distinto del autenticado)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "bills", "bill-1"), billDoc({ createdBy: BOB }))
    );
  });

  test.each([
    ["defaultAmountMinor no positivo", billDoc({ defaultAmountMinor: 0 })],
    ["defaultAmountMinor no entero", billDoc({ defaultAmountMinor: 10.5 })],
    ["currency no soportada", billDoc({ currency: "ARS" })],
    ["active distinto de true al crear", billDoc({ active: false })],
    ["recurrence con forma inválida (no map ni null)", billDoc({ recurrence: "mensual" })],
    ["trae un campo no permitido", billDoc({ notes: "extra" })],
  ])("rechaza creación de obligación inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "bills", "bill-bad"), invalidDoc)
    );
  });

  test("el owner no puede cambiar currency, timezone, createdBy ni createdAt al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/bills", "bill-1", billDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "bills", "bill-1");

    await assertFails(updateDoc(ref, { currency: "USD" }));
    await assertFails(updateDoc(ref, { timezone: "America/Mexico_City" }));
    await assertFails(updateDoc(ref, { createdBy: BOB }));
    await assertFails(updateDoc(ref, { createdAt: new Date() }));
  });

  test("note se puede borrar, pero no dejar en null ni con otro tipo; un viewer no puede", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/bills", "bill-1", billDoc({ note: "Texto" }));
    const ref = doc(aliceDb(), "spaces", "space-1", "bills", "bill-1");

    await assertFails(updateDoc(ref, { note: null, updatedAt: new Date() }));
    await assertFails(updateDoc(ref, { note: 7, updatedAt: new Date() }));
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "bills", "bill-1"), { note: deleteField(), updatedAt: new Date() })
    );
    await assertSucceeds(updateDoc(ref, { note: deleteField(), updatedAt: new Date() }));
    expect((await getDoc(ref)).data()).not.toHaveProperty("note");
  });

  test("acepta legacyId/migratedAt al crear (S-06.2, migración de Payments) y son inmutables al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "bills", "bill-migrated");

    await assertSucceeds(
      setDoc(ref, billDoc({ legacyId: "pay-1", migratedAt: NOW }))
    );
    await assertFails(updateDoc(ref, { legacyId: "pay-2" }));
  });
});

// S-06.1 (plan §8.3): solo tres estados persistidos (scheduled/paid/skipped);
// due/overdue son derivados y nunca llegan a Firestore.
describe("spaces/{spaceId}/billOccurrences", () => {
  test("el owner puede crear, leer y actualizar una ocurrencia; ya pagada no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-1");

    await assertSucceeds(setDoc(ref, billOccurrenceDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { status: "paid", updatedAt: new Date() })
    );
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar ocurrencias", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-1");

    await assertSucceeds(setDoc(ref, billOccurrenceDoc()));
    await assertSucceeds(updateDoc(ref, { status: "skipped", updatedAt: new Date() }));
  });

  test("un viewer puede leer ocurrencias pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/billOccurrences", "occ-1", billOccurrenceDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-2"), billOccurrenceDoc())
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-1"), {
        status: "skipped",
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir ocurrencias", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/billOccurrences", "occ-1", billOccurrenceDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "billOccurrences", "occ-2"), billOccurrenceDoc())
    );
  });

  test.each([
    ["amountMinor no positivo", billOccurrenceDoc({ amountMinor: 0 })],
    ["status distinto de scheduled al crear", billOccurrenceDoc({ status: "paid" })],
    ["status derivado (due) nunca se persiste", billOccurrenceDoc({ status: "due" })],
    ["trae linkedTransactionId al crear (solo se fija al pagar)", billOccurrenceDoc({ linkedTransactionId: "tx-1" })],
    ["trae un campo no permitido", billOccurrenceDoc({ notes: "extra" })],
  ])("rechaza creación de ocurrencia inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-bad"), invalidDoc)
    );
  });

  test("acepta legacyId/migratedAt al crear (S-06.2, migración de Payments)", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-migrated");

    await assertSucceeds(
      setDoc(ref, billOccurrenceDoc({ legacyId: "pay-1", migratedAt: NOW }))
    );
  });

  test("una ocurrencia programada puede pagarse u omitirse, pero una omitida es terminal", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/billOccurrences", "occ-skip", billOccurrenceDoc());
    const skipRef = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-skip");
    await assertSucceeds(updateDoc(skipRef, { status: "skipped", updatedAt: new Date() }));
    await assertFails(updateDoc(skipRef, { status: "paid", updatedAt: new Date() }));

    await seedAsOwner("spaces/space-1/billOccurrences", "occ-pay", billOccurrenceDoc());
    const payRef = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-pay");
    await assertSucceeds(
      updateDoc(payRef, {
        status: "paid",
        paidAt: new Date(),
        paidFromAccountId: "acc-1",
        linkedTransactionId: "tx-1",
        updatedAt: new Date(),
      })
    );
  });

  test("deshacer un pago (paid -> scheduled) suelta paidAt/paidFromAccountId/linkedTransactionId", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner(
      "spaces/space-1/billOccurrences",
      "occ-1",
      billOccurrenceDoc({
        status: "paid",
        paidAt: NOW,
        paidFromAccountId: "acc-1",
        linkedTransactionId: "tx-1",
      })
    );
    const ref = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-1");

    await assertSucceeds(
      updateDoc(ref, {
        status: "scheduled",
        paidAt: deleteField(),
        paidFromAccountId: deleteField(),
        linkedTransactionId: deleteField(),
        updatedAt: new Date(),
      })
    );
  });

  test("solo quien edita en Personal borra una cuota, y solo si sigue pendiente", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    for (const status of ["scheduled", "paid", "skipped"]) {
      await seedAsOwner("spaces/space-1/billOccurrences", status, billOccurrenceDoc({ status }));
    }
    const ref = (db: ReturnType<typeof aliceDb>, id: string) => doc(db, "spaces", "space-1", "billOccurrences", id);

    await assertFails(deleteDoc(ref(bobDb(), "scheduled")));
    await assertFails(deleteDoc(ref(aliceDb(), "paid")));
    await assertFails(deleteDoc(ref(aliceDb(), "skipped")));
    await assertSucceeds(deleteDoc(ref(aliceDb(), "scheduled")));

    await seedAsOwner("spaces/space-1/billOccurrences", "shared", billOccurrenceDoc());
    await seedAsOwner("spaces", "space-1", spaceDoc({ type: "household" }));
    await assertFails(deleteDoc(ref(aliceDb(), "shared")));
  });

  test("una cuota movida puede guardar la fecha que le dio la serie", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/billOccurrences", "occ-1", billOccurrenceDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-1");
    await assertSucceeds(updateDoc(ref, { dueAt: new Date(), cycleDueAt: NOW, updatedAt: new Date() }));
    await assertFails(updateDoc(ref, { cycleDueAt: "2026-01-05", updatedAt: new Date() }));
  });

  test("no se puede vincular una segunda transacción a una ocurrencia ya pagada", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner(
      "spaces/space-1/billOccurrences",
      "occ-1",
      billOccurrenceDoc({ status: "paid", linkedTransactionId: "tx-1" })
    );
    const ref = doc(aliceDb(), "spaces", "space-1", "billOccurrences", "occ-1");

    await assertFails(
      updateDoc(ref, { linkedTransactionId: "tx-2", updatedAt: new Date() })
    );
  });
});

describe("spaces/{spaceId}/recurringRules", () => {
  test("el owner puede crear, leer y actualizar una regla; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "recurringRules", "rule-1");

    await assertSucceeds(setDoc(ref, recurringRuleDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { active: false, updatedAt: new Date() }));
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar reglas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-1");

    await assertSucceeds(setDoc(ref, recurringRuleDoc({ createdBy: BOB })));
    await assertSucceeds(updateDoc(ref, { amountMinor: 200000, updatedAt: new Date() }));
  });

  test("un viewer puede leer reglas pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/recurringRules", "rule-1", recurringRuleDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-2"), recurringRuleDoc({ createdBy: BOB }))
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-1"), {
        active: false,
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir reglas", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/recurringRules", "rule-1", recurringRuleDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "recurringRules", "rule-2"), recurringRuleDoc({ createdBy: BOB }))
    );
  });

  test("no se puede crear una regla a nombre de otro usuario (createdBy distinto del autenticado)", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "recurringRules", "rule-1"),
        recurringRuleDoc({ createdBy: BOB })
      )
    );
  });

  test.each([
    ["type distinto de income/expense (v1 no admite transferencia recurrente)", recurringRuleDoc({ type: "transfer" })],
    ["amountMinor no positivo", recurringRuleDoc({ amountMinor: 0 })],
    ["currency no soportada", recurringRuleDoc({ currency: "ARS" })],
    ["recurrence ausente (obligatoria, a diferencia de Bill.recurrence)", recurringRuleDoc({ recurrence: null })],
    ["active distinto de true al crear", recurringRuleDoc({ active: false })],
    ["trae un campo no permitido", recurringRuleDoc({ notes: "extra" })],
  ])("rechaza creación de regla inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "recurringRules", "rule-bad"), invalidDoc)
    );
  });

  test("el owner no puede cambiar type, currency, timezone, createdBy ni createdAt al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/recurringRules", "rule-1", recurringRuleDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "recurringRules", "rule-1");

    await assertFails(updateDoc(ref, { type: "income" }));
    await assertFails(updateDoc(ref, { currency: "USD" }));
    await assertFails(updateDoc(ref, { timezone: "America/Mexico_City" }));
    await assertFails(updateDoc(ref, { createdBy: BOB }));
    await assertFails(updateDoc(ref, { createdAt: new Date() }));
  });
});

describe("spaces/{spaceId}/budgets", () => {
  test("el owner puede crear, leer y actualizar un presupuesto; no puede borrarlo", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "budgets", "2026-08_total");

    await assertSucceeds(setDoc(ref, budgetDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(
      updateDoc(ref, { limitMinor: 600_000, updatedAt: new Date() })
    );
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar presupuestos", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "budgets", "2026-08_total");

    await assertSucceeds(setDoc(ref, budgetDoc({ createdBy: BOB })));
    await assertSucceeds(
      updateDoc(ref, { repeatsMonthly: true, updatedAt: new Date() })
    );
  });

  test("un viewer puede leer presupuestos pero no crearlos ni actualizarlos", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/budgets", "2026-08_total", budgetDoc());

    await assertSucceeds(
      getDoc(doc(bobDb(), "spaces", "space-1", "budgets", "2026-08_total"))
    );
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "budgets", "2026-09_total"),
        budgetDoc({ periodKey: "2026-09", createdBy: BOB })
      )
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "budgets", "2026-08_total"), {
        limitMinor: 600_000,
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir presupuestos", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/budgets", "2026-08_total", budgetDoc());

    await assertFails(
      getDoc(doc(bobDb(), "spaces", "space-1", "budgets", "2026-08_total"))
    );
    await assertFails(
      setDoc(
        doc(bobDb(), "spaces", "space-1", "budgets", "2026-09_total"),
        budgetDoc({ periodKey: "2026-09", createdBy: BOB })
      )
    );
  });

  test("no se puede crear un presupuesto a nombre de otro usuario", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "budgets", "2026-08_total"),
        budgetDoc({ createdBy: BOB })
      )
    );
  });

  test.each([
    ["periodKey con mes fuera de rango", budgetDoc({ periodKey: "2026-13" })],
    ["periodKey con año corto", budgetDoc({ periodKey: "26-08" })],
    ["periodKey con separador inválido", budgetDoc({ periodKey: "2026/08" })],
    ["scope inválido", budgetDoc({ scope: "account" })],
    ["categoryId presente con scope total", budgetDoc({ categoryId: "cat-1" })],
    [
      "categoryId ausente con scope category",
      budgetDoc({ scope: "category" }),
    ],
    ["limitMinor no positivo", budgetDoc({ limitMinor: 0 })],
    ["currency no soportada", budgetDoc({ currency: "ARS" })],
    ["repeatsMonthly no booleano", budgetDoc({ repeatsMonthly: "sí" })],
    ["trae un campo no permitido", budgetDoc({ notes: "extra" })],
  ])("rechaza creación de presupuesto inválido: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "budgets", "budget-bad"),
        invalidDoc
      )
    );
  });

  test("un setDoc de creación completo sobre el mismo id determinista falla como update", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/budgets", "2026-08_total", budgetDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "budgets", "2026-08_total");

    await assertFails(
      setDoc(ref, budgetDoc({ createdAt: new Date("2026-08-02T00:00:00.000Z") }))
    );
  });

  test("el owner no puede cambiar campos inmutables al actualizar", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/budgets", "2026-08_total", budgetDoc());
    const ref = doc(aliceDb(), "spaces", "space-1", "budgets", "2026-08_total");

    await assertFails(updateDoc(ref, { periodKey: "2026-09" }));
    await assertFails(updateDoc(ref, { scope: "category" }));
    await assertFails(updateDoc(ref, { categoryId: "cat-1" }));
    await assertFails(updateDoc(ref, { currency: "USD" }));
    await assertFails(updateDoc(ref, { createdBy: BOB }));
    await assertFails(updateDoc(ref, { createdAt: new Date() }));
  });
});

describe("spaces/{spaceId}/goals", () => {
  test.each([
    "name", "targetAmountMinor", "currency", "icon", "color", "status",
    "createdBy", "createdAt", "updatedAt", "schemaVersion",
  ])("rechaza creación si falta el campo requerido %s", async (field) => {
    await seedSpaceWithOwner("space-1");
    const payload: Record<string, unknown> = goalDoc();
    delete payload[field];
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "goals", "missing"), payload)
    );
  });

  test("owner puede crear, leer, actualizar y borrar una meta", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "goals", "goal-1");
    await assertSucceeds(setDoc(ref, goalDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { status: "paused", updatedAt: new Date() }));
    await assertSucceeds(deleteDoc(ref));
  });
  test("editor puede crear y actualizar; viewer solo leer", async () => {
    await seedSpaceWithOwner("space-1"); await addMember("space-1", BOB, "editor");
    const editorRef = doc(bobDb(), "spaces", "space-1", "goals", "goal-editor");
    await assertSucceeds(setDoc(editorRef, goalDoc({ createdBy: BOB })));
    await assertSucceeds(updateDoc(editorRef, { name: "Casa", updatedAt: new Date() }));
    await testEnv.withSecurityRulesDisabled(async (context) => setDoc(doc(context.firestore(), "spaces", "space-1", "members", BOB), memberDoc({ role: "viewer" })));
    await assertSucceeds(getDoc(editorRef));
    await assertFails(setDoc(doc(bobDb(), "spaces", "space-1", "goals", "goal-2"), goalDoc({ createdBy: BOB })));
    await assertFails(updateDoc(editorRef, { name: "No", updatedAt: new Date() }));
  });
  test("no miembro no puede leer ni crear", async () => {
    await seedSpaceWithOwner("space-1"); await seedAsOwner("spaces/space-1/goals", "goal-1", goalDoc());
    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "goals", "goal-1")));
    await assertFails(setDoc(doc(bobDb(), "spaces", "space-1", "goals", "goal-2"), goalDoc({ createdBy: BOB })));
  });
  test.each([
    ["nombre vacío", goalDoc({ name: "" })], ["monto no positivo", goalDoc({ targetAmountMinor: 0 })],
    ["moneda inválida", goalDoc({ currency: "ARS" })], ["fecha inválida", goalDoc({ targetDate: "mañana" })],
    ["cuenta vacía", goalDoc({ linkedAccountId: "" })], ["icono vacío", goalDoc({ icon: "" })],
    ["color vacío", goalDoc({ color: "" })], ["estado inicial inválido", goalDoc({ status: "paused" })],
    ["createdBy ajeno", goalDoc({ createdBy: BOB })], ["createdAt inválido", goalDoc({ createdAt: "hoy" })],
    ["schema inválido", goalDoc({ schemaVersion: 1 })], ["campo extra", goalDoc({ extra: true })],
  ])("rechaza payload inválido: %s", async (_label, payload) => { await seedSpaceWithOwner("space-1"); await assertFails(setDoc(doc(aliceDb(), "spaces", "space-1", "goals", "bad"), payload)); });
  test("una meta completada puede volver a activa, pero no a pausada", async () => {
    await seedSpaceWithOwner("space-1"); await seedAsOwner("spaces/space-1/goals", "goal-1", goalDoc({ status: "completed" }));
    const ref = doc(aliceDb(), "spaces", "space-1", "goals", "goal-1");
    await assertFails(updateDoc(ref, { status: "paused", updatedAt: new Date() }));
    await assertSucceeds(updateDoc(ref, { status: "active", updatedAt: new Date() }));
  });
  test("rechaza transición archived → active y protege createdBy/createdAt", async () => {
    await seedSpaceWithOwner("space-1"); await seedAsOwner("spaces/space-1/goals", "goal-1", goalDoc({ status: "archived" }));
    const ref = doc(aliceDb(), "spaces", "space-1", "goals", "goal-1");
    await assertFails(updateDoc(ref, { status: "active", updatedAt: new Date() }));
    await assertFails(updateDoc(ref, { createdBy: BOB, updatedAt: new Date() }));
    await assertFails(updateDoc(ref, { createdAt: new Date(), updatedAt: new Date() }));
  });
});

describe("spaces/{spaceId}/goalContributions", () => {
  test.each([
    "goalId", "amountMinor", "currency", "source", "occurredAt", "createdBy",
    "createdAt", "updatedAt", "schemaVersion",
  ])("rechaza creación si falta el campo requerido %s", async (field) => {
    await seedSpaceWithOwner("space-1");
    const payload: Record<string, unknown> = goalContributionDoc();
    delete payload[field];
    await assertFails(
      setDoc(
        doc(aliceDb(), "spaces", "space-1", "goalContributions", "missing"),
        payload
      )
    );
  });

  test("owner y editor pueden crear y borrar un aporte manual; nadie puede modificarlo", async () => {
    await seedSpaceWithOwner("space-1");
    const ownerRef = doc(aliceDb(), "spaces", "space-1", "goalContributions", "c-1");
    await assertSucceeds(setDoc(ownerRef, goalContributionDoc()));
    await assertSucceeds(getDoc(ownerRef));
    await assertFails(updateDoc(ownerRef, { note: "editada" }));
    await assertSucceeds(deleteDoc(ownerRef));
    await addMember("space-1", BOB, "editor");
    const editorRef = doc(bobDb(), "spaces", "space-1", "goalContributions", "c-2");
    await assertSucceeds(setDoc(editorRef, goalContributionDoc({ createdBy: BOB })));
    await assertSucceeds(deleteDoc(editorRef));
  });
  test("viewer y no miembro no pueden borrar un aporte", async () => {
    await seedSpaceWithOwner("space-1"); await seedAsOwner("spaces/space-1/goalContributions", "c-1", goalContributionDoc());
    const ref = doc(bobDb(), "spaces", "space-1", "goalContributions", "c-1");
    await assertFails(deleteDoc(ref));
    await addMember("space-1", BOB, "viewer");
    await assertFails(deleteDoc(ref));
  });
  test("viewer puede leer pero no crear; no miembro no puede leer ni crear", async () => {
    await seedSpaceWithOwner("space-1"); await seedAsOwner("spaces/space-1/goalContributions", "c-1", goalContributionDoc()); await addMember("space-1", BOB, "viewer");
    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "goalContributions", "c-1")));
    await assertFails(setDoc(doc(bobDb(), "spaces", "space-1", "goalContributions", "c-2"), goalContributionDoc({ createdBy: BOB })));
    await seedSpaceWithOwner("space-2");
    await assertFails(getDoc(doc(bobDb(), "spaces", "space-2", "goalContributions", "c-1")));
    await assertFails(setDoc(doc(bobDb(), "spaces", "space-2", "goalContributions", "c-2"), goalContributionDoc({ createdBy: BOB })));
  });
  test.each([
    ["goalId vacío", goalContributionDoc({ goalId: "" })], ["monto no positivo", goalContributionDoc({ amountMinor: 0 })],
    ["moneda inválida", goalContributionDoc({ currency: "ARS" })], ["source inválido", goalContributionDoc({ source: "cash" })],
    ["manual con transactionId", goalContributionDoc({ transactionId: "tx-1" })],
    ["transfer sin vínculos", goalContributionDoc({ source: "transfer" })],
    ["fecha inválida", goalContributionDoc({ occurredAt: "hoy" })], ["createdBy ajeno", goalContributionDoc({ createdBy: BOB })],
    ["createdAt inválido", goalContributionDoc({ createdAt: "hoy" })], ["schema inválido", goalContributionDoc({ schemaVersion: 1 })],
    ["campo extra", goalContributionDoc({ extra: true })],
  ])("rechaza payload inválido: %s", async (_label, payload) => { await seedSpaceWithOwner("space-1"); await assertFails(setDoc(doc(aliceDb(), "spaces", "space-1", "goalContributions", "bad"), payload)); });
  test("acepta transferencia con ambos vínculos", async () => { await seedSpaceWithOwner("space-1"); await assertSucceeds(setDoc(doc(aliceDb(), "spaces", "space-1", "goalContributions", "transfer"), goalContributionDoc({ source: "transfer", transactionId: "tx-1", sourceAccountId: "acc-1" }))); });
});

// S-07.1/S-07.2 (plan §8.4): solo tres estados persistidos (pending/
// confirmed/skipped); confirmed puede volver a pending mediante el deshacer
// controlado y skipped permanece terminal.
describe("spaces/{spaceId}/recurringOccurrences", () => {
  test("el owner puede crear, leer y actualizar una ocurrencia; no puede borrarla", async () => {
    await seedSpaceWithOwner("space-1");
    const ref = doc(aliceDb(), "spaces", "space-1", "recurringOccurrences", "occ-1");

    await assertSucceeds(setDoc(ref, recurringOccurrenceDoc()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { status: "confirmed", updatedAt: new Date() }));
    await assertFails(deleteDoc(ref));
  });

  test("un editor puede crear y actualizar ocurrencias", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "editor");
    const ref = doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-1");

    await assertSucceeds(setDoc(ref, recurringOccurrenceDoc()));
    await assertSucceeds(updateDoc(ref, { status: "skipped", updatedAt: new Date() }));
  });

  test("un viewer puede leer ocurrencias pero no crearlas ni actualizarlas", async () => {
    await seedSpaceWithOwner("space-1");
    await addMember("space-1", BOB, "viewer");
    await seedAsOwner("spaces/space-1/recurringOccurrences", "occ-1", recurringOccurrenceDoc());

    await assertSucceeds(getDoc(doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-2"), recurringOccurrenceDoc())
    );
    await assertFails(
      updateDoc(doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-1"), {
        status: "skipped",
        updatedAt: new Date(),
      })
    );
  });

  test("un no miembro no puede leer ni escribir ocurrencias", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/recurringOccurrences", "occ-1", recurringOccurrenceDoc());

    await assertFails(getDoc(doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-1")));
    await assertFails(
      setDoc(doc(bobDb(), "spaces", "space-1", "recurringOccurrences", "occ-2"), recurringOccurrenceDoc())
    );
  });

  test.each([
    ["amountMinor no positivo", recurringOccurrenceDoc({ amountMinor: 0 })],
    ["status distinto de pending al crear", recurringOccurrenceDoc({ status: "confirmed" })],
    ["trae linkedTransactionId al crear (solo se fija al confirmar)", recurringOccurrenceDoc({ linkedTransactionId: "tx-1" })],
    ["trae un campo no permitido", recurringOccurrenceDoc({ notes: "extra" })],
  ])("rechaza creación de ocurrencia inválida: %s", async (_label, invalidDoc) => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(aliceDb(), "spaces", "space-1", "recurringOccurrences", "occ-bad"), invalidDoc)
    );
  });

  test("una ocurrencia pendiente puede confirmarse u omitirse; confirmed puede deshacerse", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner("spaces/space-1/recurringOccurrences", "occ-skip", recurringOccurrenceDoc());
    const skipRef = doc(aliceDb(), "spaces", "space-1", "recurringOccurrences", "occ-skip");
    await assertSucceeds(updateDoc(skipRef, { status: "skipped", updatedAt: new Date() }));
    await assertFails(updateDoc(skipRef, { status: "confirmed", updatedAt: new Date() }));

    await seedAsOwner("spaces/space-1/recurringOccurrences", "occ-confirm", recurringOccurrenceDoc());
    const confirmRef = doc(aliceDb(), "spaces", "space-1", "recurringOccurrences", "occ-confirm");
    await assertSucceeds(
      updateDoc(confirmRef, {
        status: "confirmed",
        confirmedAt: new Date(),
        linkedTransactionId: "tx-1",
        updatedAt: new Date(),
      })
    );
    await assertSucceeds(updateDoc(confirmRef, { status: "pending", updatedAt: new Date() }));
    await assertSucceeds(
      updateDoc(confirmRef, {
        status: "pending",
        confirmedAt: deleteField(),
        linkedTransactionId: deleteField(),
        updatedAt: new Date(),
      })
    );
  });

  test("no se puede vincular una segunda transacción a una ocurrencia ya confirmada", async () => {
    await seedSpaceWithOwner("space-1");
    await seedAsOwner(
      "spaces/space-1/recurringOccurrences",
      "occ-1",
      recurringOccurrenceDoc({ status: "confirmed", linkedTransactionId: "tx-1" })
    );
    const ref = doc(aliceDb(), "spaces", "space-1", "recurringOccurrences", "occ-1");

    await assertFails(updateDoc(ref, { linkedTransactionId: "tx-2", updatedAt: new Date() }));
  });
});

describe("users/{uid}/spaceRefs", () => {
  test("el dueño puede leer sus spaceRefs; otro usuario no puede", async () => {
    await seedSpaceWithOwner("space-1");
    await assertSucceeds(getDoc(doc(aliceDb(), "users", ALICE, "spaceRefs", "space-1")));
    await assertFails(getDoc(doc(bobDb(), "users", ALICE, "spaceRefs", "space-1")));
  });

  test("no se puede crear un spaceRef propio apuntando a un espacio ajeno ya existente", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      setDoc(doc(bobDb(), "users", BOB, "spaceRefs", "space-1"), spaceRefDoc())
    );
  });

  test("no se puede editar ni borrar un spaceRef", async () => {
    await seedSpaceWithOwner("space-1");
    await assertFails(
      updateDoc(doc(aliceDb(), "users", ALICE, "spaceRefs", "space-1"), { role: "editor" })
    );
    await assertFails(deleteDoc(doc(aliceDb(), "users", ALICE, "spaceRefs", "space-1")));
  });
});

// S-05.8a (plan §12.3 pasos 6/8); auto-creación añadida en S-INS.3 (ADR-0012:
// "sin migración, cada usuario se re-registra directo en v2" — dejó de tener
// sentido exigir un paso de Admin SDK por cada persona real). El dueño puede
// CREAR su propio flag, únicamente en schemaVersion 2 y con forma exacta;
// una vez creado (por sí mismo o por el Admin SDK), nadie puede editarlo ni
// borrarlo desde el cliente — revertir a v1 sigue siendo exclusivo del Admin
// SDK, que ignora las reglas por diseño.
describe("cutoverFlags", () => {
  const cutoverFlagDoc = (overrides: Record<string, unknown> = {}) => ({
    uid: ALICE,
    schemaVersion: 2,
    activatedAt: NOW,
    ...overrides,
  });

  test("el dueño puede leer su propio flag; otro usuario no puede", async () => {
    await seedAsOwner("cutoverFlags", ALICE, cutoverFlagDoc());
    await assertSucceeds(getDoc(doc(aliceDb(), "cutoverFlags", ALICE)));
    await assertFails(getDoc(doc(bobDb(), "cutoverFlags", ALICE)));
  });

  test("un usuario no autenticado no puede leer un flag", async () => {
    await seedAsOwner("cutoverFlags", ALICE, cutoverFlagDoc());
    await assertFails(getDoc(doc(anonDb(), "cutoverFlags", ALICE)));
  });

  test("el dueño puede crear su propio flag en schemaVersion 2; otro usuario no puede crearlo por él", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), "cutoverFlags", ALICE), cutoverFlagDoc()));
    await assertFails(setDoc(doc(bobDb(), "cutoverFlags", ALICE), cutoverFlagDoc()));
  });

  test.each([
    ["schemaVersion 1 (solo el Admin SDK puede revertir/activar en 1)", cutoverFlagDoc({ schemaVersion: 1 })],
    ["uid distinto al del path", cutoverFlagDoc({ uid: BOB })],
    ["sin activatedAt", (() => {
      const { activatedAt, ...rest } = cutoverFlagDoc();
      return rest;
    })()],
    ["activatedAt no es timestamp", cutoverFlagDoc({ activatedAt: "hoy" })],
    ["trae un campo no permitido", cutoverFlagDoc({ notes: "extra" })],
  ])("el dueño no puede crear su flag con forma inválida: %s", async (_label, payload) => {
    await assertFails(setDoc(doc(aliceDb(), "cutoverFlags", ALICE), payload));
  });

  test("nadie puede editar ni borrar un flag ya existente, ni siquiera el propio dueño", async () => {
    await seedAsOwner("cutoverFlags", ALICE, cutoverFlagDoc({ schemaVersion: 1 }));
    await assertFails(
      updateDoc(doc(aliceDb(), "cutoverFlags", ALICE), { schemaVersion: 2 })
    );
    await assertFails(deleteDoc(doc(aliceDb(), "cutoverFlags", ALICE)));
    // Tampoco "recrear" uno que ya existe (create solo aplica a documentos
    // inexistentes; sobre uno existente, Firestore lo evalúa como update).
    await assertFails(setDoc(doc(aliceDb(), "cutoverFlags", ALICE), cutoverFlagDoc()));
  });
});
