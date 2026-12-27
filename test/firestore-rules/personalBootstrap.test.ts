import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  disableNetwork,
  doc,
  getDocFromServer,
  getDocsFromServer,
  setDoc,
  Transaction,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import {
  ensureUnassignedAccount,
  UNASSIGNED_ACCOUNT_ID,
} from "../../src/data/firebase/repositories/accountsRepository";
import { ensurePersonalSpace } from "../../src/data/firebase/repositories/spacesRepository";

// Nunca se inicializa la configuración de Firebase de la app en esta suite.
jest.mock("../../src/database", () => ({}));

const PROJECT_ID = "easy-expenses-rules-test";
const UID = "bootstrap-user";
const OTHER_UID = "bootstrap-other";
const NOW = new Date("2026-08-13T00:00:00Z");
const CANONICAL_ID = `personal_${UID}`;
const LEGACY_ID = "z0kYg96s3D2U1bE4tC5Q";
const owner = { role: "owner" };
// doc() adapta compat a modular sin inicializar otra instancia. Verificar
// el destino antes de toda operación, también para los fixtures.
const dbFor = (ctx: RulesTestContext) => {
  const db = doc(ctx.firestore(), "bootstrapProbe/client").firestore;
  const { settings } = db.toJSON() as { settings?: { host?: string; ssl?: boolean } };
  if (db.app.options.projectId !== PROJECT_ID ||
      settings?.host !== process.env.FIRESTORE_EMULATOR_HOST || settings?.ssl !== false) {
    throw new Error("El cliente no está conectado al Firestore Emulator local esperado.");
  }
  return db;
};
const client = (uid = UID) => dbFor(testEnv.authenticatedContext(uid));
const ownRef = (db: Firestore, spaceId: string, uid = UID) =>
  doc(db, "users", uid, "spaceRefs", spaceId);
const member = (db: Firestore, spaceId: string, uid = UID) =>
  doc(db, "spaces", spaceId, "members", uid);
const account = (db: Firestore, spaceId: string) =>
  doc(db, "spaces", spaceId, "accounts", UNASSIGNED_ACCOUNT_ID);

let testEnv: RulesTestEnvironment;
beforeAll(async () => {
  const endpoint = /^(127\.0\.0\.1|localhost):(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? "");
  if (!endpoint) throw new Error("Esta suite requiere FIRESTORE_EMULATOR_HOST en loopback.");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: endpoint[1],
      port: Number(endpoint[2]),
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
    },
  });
});
afterEach(async () => {
  jest.restoreAllMocks();
  await testEnv?.clearFirestore();
});
afterAll(async () => testEnv?.cleanup());

const spaceData = (ownerId = UID, type = "personal") => ({
  type, name: "Anterior", ownerId, baseCurrency: "EUR",
  timezone: "Europe/Madrid", createdAt: NOW, updatedAt: NOW, schemaVersion: 2,
});

const seedOwnedSpace = async (spaceId: string, type = "personal") => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = dbFor(ctx);
    await setDoc(doc(db, "spaces", spaceId), spaceData(UID, type));
    await setDoc(member(db, spaceId), { ...owner, displayNameSnapshot: "Anterior", joinedAt: NOW });
    await setDoc(ownRef(db, spaceId), owner);
  });
};

const spaceIds = async () => {
  let ids: string[] = [];
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    ids = (await getDocsFromServer(collection(dbFor(ctx), "spaces"))).docs.map((snap) => snap.id);
  });
  return ids;
};

const readBootstrap = async (db: Firestore, spaceId: string) => ({
  space: (await getDocFromServer(doc(db, "spaces", spaceId))).data(),
  member: (await getDocFromServer(member(db, spaceId))).data(),
  ref: (await getDocFromServer(ownRef(db, spaceId))).data(),
  account: (await getDocFromServer(account(db, spaceId))).data(),
});

// JS usa lecturas optimistas: se pausa tras la respuesta de ausencia,
// sin adquirir un lock. Los reintentos pasan sin volver a bloquearse.
const gate = () => {
  let hits = 0;
  let release: () => void;
  const ready = new Promise<void>((resolve) => { release = resolve; });
  return {
    get hits() { return hits; },
    async wait() {
      if (++hits === 2) release();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          ready,
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("No llegaron dos lecturas a la barrera")), 8000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
};

it("dos instancias leen ausencia en ambas transacciones y completan el bootstrap sin sobrescribir", async () => {
  const a = client();
  const b = client();
  expect(a).not.toBe(b);

  const refGate = gate();
  const accountGate = gate();
  const originalGet = Transaction.prototype.get;
  jest.spyOn(Transaction.prototype, "get").mockImplementation(async function (this: Transaction, ref) {
    const snap = await originalGet.call(this, ref);
    if (!snap.exists()) {
      if (ref.path === ownRef(a, CANONICAL_ID).path) await refGate.wait();
      if (ref.path === account(a, CANONICAL_ID).path) await accountGate.wait();
    }
    return snap;
  });
  const device = jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions");
  const locale = Intl.DateTimeFormat().resolvedOptions();
  device.mockReturnValueOnce({ ...locale, timeZone: "America/Bogota" });
  device.mockReturnValueOnce({ ...locale, timeZone: "Europe/Madrid" });

  const boot = async (db: Firestore, name: string) => {
    const id = await ensurePersonalSpace(UID, name, db);
    expect(await ensureUnassignedAccount(id, UID, db)).toBe(UNASSIGNED_ACCOUNT_ID);
    return id;
  };
  expect(await Promise.all([boot(a, "Uno"), boot(b, "Dos")])).toEqual([CANONICAL_ID, CANONICAL_ID]);
  expect(refGate.hits).toBe(2);
  expect(accountGate.hits).toBe(2);
  expect(await spaceIds()).toEqual([CANONICAL_ID]);
  expect((await getDocsFromServer(collection(a, "users", UID, "spaceRefs"))).docs.map((ref) => ref.id))
    .toEqual([CANONICAL_ID]);
  expect((await getDocsFromServer(collection(a, "spaces", CANONICAL_ID, "members"))).docs.map((ref) => ref.id))
    .toEqual([UID]);
  expect((await getDocsFromServer(collection(a, "spaces", CANONICAL_ID, "accounts"))).docs.map((ref) => ref.id))
    .toEqual([UNASSIGNED_ACCOUNT_ID]);
  const initial = await readBootstrap(a, CANONICAL_ID);
  expect(initial.space).toMatchObject({ ownerId: UID, type: "personal", baseCurrency: "COP" });
  expect(initial.ref).toEqual(owner);
  expect(initial.member).toMatchObject({ ...owner, joinedAt: initial.space?.createdAt });
  expect([["America/Bogota", "Uno"], ["Europe/Madrid", "Dos"]])
    .toContainEqual([initial.space?.timezone, initial.member?.displayNameSnapshot]);
  expect(initial.account).toMatchObject({ name: "Sin asignar", currency: "COP", openingBalanceMinor: 0 });

  await updateDoc(account(a, CANONICAL_ID), {
    name: "Editada", openingBalanceMinor: 300, includeInTotal: false, updatedAt: NOW,
  });
  const edited = await readBootstrap(a, CANONICAL_ID);
  expect(await boot(b, "Otro nombre")).toBe(CANONICAL_ID);
  expect(await readBootstrap(b, CANONICAL_ID)).toEqual(edited);

  const otherId = await ensurePersonalSpace(OTHER_UID, "Otro UID", client(OTHER_UID));
  expect(otherId).not.toBe(CANONICAL_ID);
  expect(await spaceIds()).toEqual([otherId, CANONICAL_ID].sort());
});

it("conserva el Personal de ID anterior aunque Hogar aparezca primero", async () => {
  await seedOwnedSpace("a-hogar", "household");
  const a = client();
  // El batch de los clientes anteriores sigue pasando las reglas.
  const batch = writeBatch(a);
  batch.set(doc(a, "spaces", LEGACY_ID), spaceData());
  batch.set(member(a, LEGACY_ID), { ...owner, displayNameSnapshot: "Anterior", joinedAt: NOW });
  batch.set(ownRef(a, LEGACY_ID), owner);
  await batch.commit();
  const before = await readBootstrap(a, LEGACY_ID);
  expect(await ensurePersonalSpace(UID, "Nombre nuevo", a)).toBe(LEGACY_ID);
  expect(await readBootstrap(a, LEGACY_ID)).toEqual(before);
  await ensureUnassignedAccount(LEGACY_ID, UID, a);
  expect((await getDocFromServer(account(a, LEGACY_ID))).data()).toMatchObject({ currency: "EUR" });
  expect(await spaceIds()).toEqual(["a-hogar", LEGACY_ID]);
});

it("reserva el ID canónico para Personal y para el UID correspondiente", async () => {
  const a = client();
  const other = client(OTHER_UID);
  await expect(setDoc(doc(other, "spaces", CANONICAL_ID), spaceData(OTHER_UID)))
    .rejects.toMatchObject({ code: "permission-denied" });
  await expect(setDoc(doc(a, "spaces", CANONICAL_ID), spaceData(UID, "household")))
    .rejects.toMatchObject({ code: "permission-denied" });
  expect(await spaceIds()).toEqual([]);
  await expect(ensurePersonalSpace(UID, "Uno", a)).resolves.toBe(CANONICAL_ID);
});

it("exige crear el espacio propio al dar de alta la membresía inicial y su índice", async () => {
  const db = client();
  const spaceId = "personal-inicial";
  await expect(setDoc(member(db, spaceId), { ...owner, displayNameSnapshot: "Uno", joinedAt: NOW }))
    .rejects.toMatchObject({ code: "permission-denied" });
  await expect(setDoc(ownRef(db, spaceId), owner))
    .rejects.toMatchObject({ code: "permission-denied" });
  const create = (type: string) => {
    const batch = writeBatch(db);
    batch.set(doc(db, "spaces", spaceId), spaceData(UID, type));
    batch.set(member(db, spaceId), { ...owner, displayNameSnapshot: "Uno", joinedAt: NOW });
    batch.set(ownRef(db, spaceId), owner);
    return batch.commit();
  };
  // Un espacio compartido solo nace en Functions, tenga el ID que tenga.
  await expect(create("household")).rejects.toMatchObject({ code: "permission-denied" });
  await expect(create("group")).rejects.toMatchObject({ code: "permission-denied" });
  await create("personal");
  expect((await readBootstrap(db, spaceId)).space).toMatchObject({ ownerId: UID, type: "personal" });
});

it("reserva los IDs de creación de Hogar para el servidor", async () => {
  const db = client();
  const spaceId = `household_${"a".repeat(64)}`;
  await expect(setDoc(doc(db, "spaces", spaceId), spaceData(UID, "household")))
    .rejects.toMatchObject({ code: "permission-denied" });
});

it("no reemplaza ni repara un ID canónico ocupado antes de la reserva", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = dbFor(ctx);
    const space = doc(db, "spaces", CANONICAL_ID);
    await setDoc(space, spaceData(OTHER_UID, "household"));
  });
  await expect(ensurePersonalSpace(UID, "Uno", client()))
    .rejects.toMatchObject({ code: "permission-denied" });
  expect(await spaceIds()).toEqual([CANONICAL_ID]);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = dbFor(ctx);
    const existing = await readBootstrap(db, CANONICAL_ID);
    expect(existing.space).toMatchObject({ ownerId: OTHER_UID, type: "household" });
    expect(existing).toMatchObject({ member: undefined, ref: undefined, account: undefined });
  });
});

it("crea Personal si el índice solo contiene Hogar", async () => {
  await seedOwnedSpace("a-hogar", "household");
  await expect(ensurePersonalSpace(UID, "Uno", client())).resolves.toBe(CANONICAL_ID);
  expect(await spaceIds()).toEqual(["a-hogar", CANONICAL_ID]);
});

it("no elige ni modifica si hay dos Personales anteriores", async () => {
  await seedOwnedSpace(LEGACY_ID);
  await seedOwnedSpace(CANONICAL_ID);
  const a = client();
  const before = await Promise.all([readBootstrap(a, LEGACY_ID), readBootstrap(a, CANONICAL_ID)]);
  await expect(ensurePersonalSpace(UID, "Uno", a)).rejects.toThrow("varios espacios Personales");
  expect(await Promise.all([readBootstrap(a, LEGACY_ID), readBootstrap(a, CANONICAL_ID)])).toEqual(before);
  expect(await spaceIds()).toEqual([CANONICAL_ID, LEGACY_ID]);
});

it("no convierte permisos, desconexión ni refs no verificables en ausencia", async () => {
  await expect(ensurePersonalSpace(UID, "Otro UID", client(OTHER_UID)))
    .rejects.toMatchObject({ code: "permission-denied" });
  const offline = client();
  await disableNetwork(offline);
  await expect(ensurePersonalSpace(UID, "Sin conexión", offline)).rejects.toMatchObject({ code: "unavailable" });
  // La regla rechaza un nombre vacío en member: tampoco queda space ni ref.
  await expect(ensurePersonalSpace(UID, "", client())).rejects.toMatchObject({ code: "permission-denied" });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = dbFor(ctx);
    expect((await getDocFromServer(member(db, CANONICAL_ID))).exists()).toBe(false);
    await setDoc(ownRef(db, LEGACY_ID), owner);
  });
  await expect(ensurePersonalSpace(UID, "Ref rota", client()))
    .rejects.toMatchObject({ code: "permission-denied" });
  expect(await spaceIds()).toEqual([]);
  expect((await getDocsFromServer(collection(client(), "users", UID, "spaceRefs"))).docs.map((ref) => ref.id))
    .toEqual([LEGACY_ID]);
});
