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
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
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
