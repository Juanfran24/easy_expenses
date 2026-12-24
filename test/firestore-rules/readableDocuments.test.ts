// Un solo documento que el conversor no pueda leer tumba la lista de todo el espacio.
// Se escribe por REST, como haría un cliente modificado: el SDK no deja enviar enteros de 64 bits.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  disableNetwork, doc, enableNetwork, getDocFromCache, getDocFromServer, serverTimestamp, setDoc, updateDoc,
  type DocumentData, type QueryDocumentSnapshot,
} from "firebase/firestore";
import { accountFromFirestore } from "../../src/data/firebase/converters/account";
import { billFromFirestore } from "../../src/data/firebase/converters/bill";
import { billOccurrenceFromFirestore } from "../../src/data/firebase/converters/billOccurrence";
import { budgetFromFirestore } from "../../src/data/firebase/converters/budget";
import { financeTransactionFromFirestore } from "../../src/data/firebase/converters/financeTransaction";
import { goalFromFirestore } from "../../src/data/firebase/converters/goal";
import { goalContributionFromFirestore } from "../../src/data/firebase/converters/goalContribution";
import { recurringOccurrenceFromFirestore } from "../../src/data/firebase/converters/recurringOccurrence";
import { recurringRuleFromFirestore } from "../../src/data/firebase/converters/recurringRule";
import { spaceCategoryFromFirestore } from "../../src/data/firebase/converters/spaceCategory";

const PROJECT = "demo-easy-expenses-readable-documents";
const UID = "owner";
const NOW = new Date("2026-12-24T15:00:00Z");
const MAX = BigInt(Number.MAX_SAFE_INTEGER);
const { host } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);

type Data = Record<string, unknown>;
const encode = (value: unknown): object => {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "bigint" || Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === "number") return { doubleValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: encodeFields(value as Data) } };
};
const encodeFields = (data: Data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));

const segment = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = `${segment({ alg: "none", type: "JWT" })}.${segment({
  iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, iat: 0, exp: 3600, auth_time: 0, sub: UID, user_id: UID,
})}.`;
const database = `projects/${PROJECT}/databases/(default)`;
const send = async (write: object, bearer: string) => (await fetch(`http://${host}/v1/${database}/documents:commit`, {
  method: "POST",
  headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
  body: JSON.stringify({ writes: [write] }),
})).status;
const nameOf = (path: string) => `${database}/documents/${path}`;
// En los movimientos, las reglas exigen que `updatedAt` lo ponga el servidor.
const commit = (path: string, { updatedAt, ...data }: Data, fieldPaths?: string[]) => {
  const byServer = path.includes("/transactions/");
  return send({
    update: { name: nameOf(path), fields: encodeFields(byServer ? data : { ...data, updatedAt }) },
    ...(fieldPaths ? { updateMask: { fieldPaths: fieldPaths.filter((field) => !byServer || field !== "updatedAt") } } : {}),
    ...(byServer ? { updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }] } : {}),
  }, token);
};
// El emulador acepta «owner» como administrador: escribe sin pasar por las reglas.
const seed = (path: string, data: Data) => send({ update: { name: nameOf(path), fields: encodeFields(data) } }, "owner");
const remove = (path: string) => send({ delete: nameOf(path) }, "owner");
const ALLOWED = 200;
const DENIED = 403;

let testEnv: RulesTestEnvironment;
let db: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;
beforeAll(async () => {
  const [hostname, port] = host.split(":");
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: hostname, port: Number(port), rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
  db = testEnv.authenticatedContext(UID).firestore();
});
beforeEach(async () => {
  await testEnv.clearFirestore();
  await seed("spaces/s", {
    name: "Personal", type: "personal", baseCurrency: "COP", timezone: "America/Bogota", ownerId: UID,
    createdAt: NOW, updatedAt: NOW, schemaVersion: 2,
  });
  await seed(`spaces/s/members/${UID}`, { role: "owner", displayNameSnapshot: "QA", joinedAt: NOW });
});
afterAll(() => testEnv.cleanup());

const dates = { createdAt: NOW, updatedAt: NOW, schemaVersion: 2 };
const common = { ...dates, createdBy: UID };
const recurrence = { frequency: "monthly", interval: 1, dayOfMonth: 5, startsAt: NOW, endsAt: null, count: null };
const collections: Record<string, { base: Data; read: (snapshot: QueryDocumentSnapshot<DocumentData>) => unknown }> = {
  accounts: {
    base: { ...common, name: "Nequi", type: "wallet", currency: "COP", openingBalanceMinor: 0, includeInTotal: true, sortOrder: 0 },
    read: accountFromFirestore,
  },
  categories: { base: { ...common, name: "Mercado", type: "expense", icon: "cart", color: "#37CAA0" }, read: spaceCategoryFromFirestore },
  transactions: {
    base: {
      ...common, type: "expense", status: "posted", amountMinor: 1, currency: "COP", occurredAt: NOW,
      accountId: "a", categoryId: "c", updatedBy: UID,
    },
    read: financeTransactionFromFirestore,
  },
  bills: {
    base: {
      ...common, name: "Arriendo", defaultAmountMinor: 1, currency: "COP", categoryId: "c", recurrence: null,
      reminderOffsetsDays: [], timezone: "America/Bogota", active: true,
    },
    read: billFromFirestore,
  },
  billOccurrences: { base: { ...dates, billId: "b", dueAt: NOW, amountMinor: 1, status: "scheduled" }, read: billOccurrenceFromFirestore },
  recurringRules: {
    base: {
      ...common, type: "expense", amountMinor: 1, currency: "COP", categoryId: "c", accountId: "a", recurrence,
      timezone: "America/Bogota", active: true,
    },
    read: recurringRuleFromFirestore,
  },
  recurringOccurrences: { base: { ...dates, ruleId: "r", occurredAt: NOW, amountMinor: 1, status: "pending" }, read: recurringOccurrenceFromFirestore },
  budgets: {
    base: { ...common, periodKey: "2026-12", scope: "total", limitMinor: 1, currency: "COP", repeatsMonthly: false },
    read: budgetFromFirestore,
  },
  goals: {
    base: { ...common, name: "Viaje", targetAmountMinor: 1, currency: "COP", icon: "flight", color: "#37CAA0", status: "active" },
    read: goalFromFirestore,
  },
  goalContributions: {
    base: { ...common, goalId: "g", amountMinor: 1, currency: "COP", source: "manual", occurredAt: NOW },
    read: goalContributionFromFirestore,
  },
};

const text = (max: number) => ({ valid: ["a", "ñ".repeat(max)], invalid: ["", "a".repeat(max + 1), 7, null] });
const amount = { valid: [1, MAX], invalid: [0, -1, 1.5, MAX + 1n, "1", null] };
const { endsAt: _endsAt, count: _count, dayOfMonth: _day, ...minimalRule } = recurrence;
const without = (field: string) => Object.fromEntries(Object.entries(recurrence).filter(([key]) => key !== field));
const rule = {
  valid: [
    minimalRule,
    { ...minimalRule, frequency: "weekly", weekday: 0, count: 3 },
    { ...recurrence, frequency: "yearly", dayOfMonth: 31, endsAt: NOW, interval: 2 },
  ],
  invalid: [
    {}, "mensual", [], without("frequency"), without("interval"), without("startsAt"),
    { ...recurrence, frequency: "daily" }, { ...recurrence, interval: 0 }, { ...recurrence, interval: MAX + 1n },
    { ...recurrence, weekday: 7 }, { ...recurrence, weekday: null }, { ...recurrence, dayOfMonth: 0 },
    { ...recurrence, dayOfMonth: 32 }, { ...recurrence, dayOfMonth: null }, { ...recurrence, count: 0 },
    { ...recurrence, startsAt: "hoy" }, { ...recurrence, startsAt: null }, { ...recurrence, endsAt: "mañana" },
    { ...recurrence, extra: true },
  ],
};

// Un aporte y el importe de una ocurrencia no se pueden editar.
const CREATE_ONLY = ["recurringOccurrences", "goalContributions"];
const cases: [collection: string, field: string, values: { valid: unknown[]; invalid: unknown[] }][] = [
  ["accounts", "name", text(200)],
  ["accounts", "openingBalanceMinor", { valid: [0, MAX], invalid: [-1, 1.5, MAX + 1n, "1"] }],
  ["accounts", "sortOrder", { valid: [-1, 0, MAX], invalid: [1.5, MAX + 1n, -MAX - 1n] }],
  ["categories", "name", text(200)],
  ["transactions", "amountMinor", amount],
  ["transactions", "payee", text(200)],
  ["transactions", "note", text(1000)],
  ["bills", "name", text(200)],
  ["bills", "defaultAmountMinor", amount],
  ["bills", "note", text(1000)],
  ["bills", "recurrence", { valid: [null, ...rule.valid], invalid: rule.invalid }],
  ["bills", "reminderOffsetsDays", {
    valid: [[], [0], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]],
    invalid: [
      "1", [-1], [1.5], ["1"], [null], [MAX + 1n], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      ...Array.from({ length: 10 }, (_, index) => Array.from({ length: 10 }, (_item, position) => position === index ? "x" : 1)),
    ],
  }],
  ["billOccurrences", "amountMinor", amount],
  ["recurringRules", "amountMinor", amount],
  ["recurringRules", "payee", text(200)],
  ["recurringRules", "note", text(1000)],
  ["recurringRules", "recurrence", { valid: rule.valid, invalid: [null, ...rule.invalid] }],
  ["recurringOccurrences", "amountMinor", amount],
  ["budgets", "limitMinor", amount],
  ["goals", "name", text(200)],
  ["goals", "targetAmountMinor", amount],
  ["goalContributions", "amountMinor", amount],
  ["goalContributions", "note", text(1000)],
];

const readBack = async (path: string, collection: string) => {
  const snapshot = await getDocFromServer(doc(db, path));
  collections[collection].read(snapshot as QueryDocumentSnapshot<DocumentData>);
};
const describeValue = (value: unknown) =>
  JSON.stringify(value, (_key, item) => typeof item === "bigint" ? String(item) : item).slice(0, 80);

test.each(cases)("%s.%s: las reglas solo aceptan lo que la app puede leer", async (collection, field, { valid, invalid }) => {
  const { base } = collections[collection];
  const path = `spaces/s/${collection}/new`;
  const results: string[] = [];
  const check = async (value: unknown, expected: number) => {
    await remove(path);
    const created = await commit(path, { ...base, [field]: value });
    if (created !== expected) results.push(`crear ${describeValue(value)}: ${created}`);
    if (created === ALLOWED) await readBack(path, collection);
    if (CREATE_ONLY.includes(collection)) return;

    await seed(path, base);
    const updated = await commit(path, { [field]: value, updatedAt: new Date() }, [field, "updatedAt"]);
    // Un valor igual al guardado no es un cambio.
    if (updated !== expected) results.push(`editar ${describeValue(value)}: ${updated}`);
    if (updated === ALLOWED) await readBack(path, collection);
  };
  for (const value of valid) await check(value, ALLOWED);
  for (const value of invalid) await check(value, DENIED);
  expect(results).toEqual([]);
});

test.each([
  ["accounts", { name: "a".repeat(300) }, { includeInTotal: false }],
  ["categories", { name: "a".repeat(300) }, { color: "#000000" }],
  ["transactions", { payee: "", note: "a".repeat(2000) }, { amountMinor: 2 }],
  ["bills", { name: "a".repeat(300), note: "", reminderOffsetsDays: Array(12).fill(1), recurrence: { frequency: "daily" } }, { active: false }],
  ["recurringRules", { payee: "", recurrence: { frequency: "daily" } }, { active: false }],
  ["goals", { name: "a".repeat(300) }, { color: "#000000" }],
])("%s: un documento anterior fuera de los topes se puede editar sin tocar esos campos", async (collection, old, patch) => {
  const path = `spaces/s/${collection}/old`;
  await seed(path, { ...collections[collection].base, ...old });
  await expect(commit(path, { ...patch, updatedAt: new Date() }, [...Object.keys(patch), "updatedAt"])).resolves.toBe(ALLOWED);
});

test("los documentos con todos los campos al máximo caben en el límite de expresiones de las reglas", async () => {
  const fullRule = { ...recurrence, weekday: 1, endsAt: NOW, count: 12 };
  const full: Record<string, Data> = {
    bills: {
      name: "a".repeat(200), defaultAmountMinor: MAX, defaultAccountId: "a", note: "a".repeat(1000), recurrence: fullRule,
      reminderOffsetsDays: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
    },
    recurringRules: { amountMinor: MAX, payee: "a".repeat(200), note: "a".repeat(1000), recurrence: fullRule },
    transactions: {
      amountMinor: MAX, payee: "a".repeat(200), note: "a".repeat(1000), costNature: "fixed", paidByMemberId: UID,
    },
  };
  for (const [collection, fields] of Object.entries(full)) {
    const { base } = collections[collection];
    await expect(commit(`spaces/s/${collection}/new`, { ...base, ...fields })).resolves.toBe(ALLOWED);
    await seed(`spaces/s/${collection}/old`, base);
    const patch: Data = { ...fields, updatedAt: new Date() };
    await expect(commit(`spaces/s/${collection}/old`, patch, Object.keys(patch))).resolves.toBe(ALLOWED);
    await readBack(`spaces/s/${collection}/old`, collection);
  }
});

test("un movimiento cuya hora aún no confirma el servidor se puede leer; uno guardado sin hora, no", async () => {
  const ref = doc(db, "spaces/s/transactions/pending");
  const read = async () => financeTransactionFromFirestore(await getDocFromCache(ref) as QueryDocumentSnapshot<DocumentData>);
  await disableNetwork(db);
  const writes = [setDoc(ref, { ...collections.transactions.base, updatedAt: serverTimestamp() })];
  expect((await getDocFromCache(ref)).get("updatedAt")).toBeNull();
  expect((await read()).updatedAt).toBeInstanceOf(Date);
  writes.push(updateDoc(ref, { amountMinor: 2, updatedAt: serverTimestamp() }));
  expect(await read()).toMatchObject({ amountMinor: 2, updatedAt: expect.any(Date) });
  await enableNetwork(db);
  await Promise.all(writes);

  await seed("spaces/s/transactions/broken", { ...collections.transactions.base, updatedAt: null });
  await expect(readBack("spaces/s/transactions/broken", "transactions")).rejects.toThrow(/toDate/);
});
