// Ejecuta el repositorio real contra las reglas: cubre que la operación completa pase y que no se pueda hacer a medias.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import {
  getGoalContributionByTransaction,
  undoGoalContribution,
} from "../../src/data/firebase/repositories/goalContributionsRepository";
import { updateTransaction } from "../../src/data/firebase/repositories/transactionsRepository";
import { GoalContributionLockedError } from "../../src/features/goals/goalInvariants";

let mockDatabase: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;
jest.mock("../../src/database", () => ({
  get database() { return mockDatabase; },
  auth: { currentUser: null },
}));

const SPACE = "space-1";
const OWNER = "owner";
const NOW = new Date("2026-12-24T15:00:00Z");
const common = { createdBy: OWNER, createdAt: NOW, updatedAt: NOW, schemaVersion: 2 };
const goal = (overrides = {}) => ({
  ...common, name: "Viaje", targetAmountMinor: 100, currency: "COP", icon: "flight", color: "#37CAA0", status: "active", ...overrides,
});
const manual = (amountMinor: number, overrides = {}) => ({
  ...common, goalId: "goal-1", amountMinor, currency: "COP", source: "manual", occurredAt: NOW, ...overrides,
});
const byTransfer = (amountMinor: number) =>
  manual(amountMinor, { source: "transfer", transactionId: "tx-1", sourceAccountId: "checking" });
const transfer = (amountMinor: number, overrides = {}) => ({
  ...common, type: "transfer", status: "posted", amountMinor, currency: "COP", occurredAt: NOW,
  sourceAccountId: "checking", destinationAccountId: "savings", updatedBy: OWNER, ...overrides,
});

let testEnv: RulesTestEnvironment;
const at = (path: string) => doc(mockDatabase, "spaces", SPACE, ...path.split("/"));
const signIn = (uid: string) => { mockDatabase = testEnv.authenticatedContext(uid).firestore(); };
const seed = (documents: Record<string, object>) => testEnv.withSecurityRulesDisabled(async (context) => {
  await Promise.all(Object.entries(documents).map(([path, data]) =>
    setDoc(doc(context.firestore(), "spaces", SPACE, ...path.split("/")), data)));
});
const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    data = (await getDoc(doc(context.firestore(), "spaces", SPACE, ...path.split("/")))).data();
  });
  return data;
};

beforeAll(async () => {
  const { hostname, port } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-easy-expenses-goal-undo",
    firestore: { host: hostname, port: Number(port), rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "spaces", SPACE), {
      ...common, name: "Casa", type: "household", baseCurrency: "COP", timezone: "America/Bogota", ownerId: OWNER,
    });
  });
  const member = (role: string) => ({ role, displayNameSnapshot: role, joinedAt: NOW });
  const account = (name: string) => ({
    ...common, name, type: "wallet", currency: "COP", openingBalanceMinor: 0, includeInTotal: true, sortOrder: 0,
  });
  await seed({
    "members/owner": member("owner"), "members/editor": member("editor"), "members/viewer": member("viewer"),
    "accounts/checking": account("Corriente"), "accounts/savings": account("Ahorros"),
    "goals/goal-1": goal(),
  });
  signIn("editor");
});

afterAll(() => testEnv.cleanup());

test("deshace un aporte manual sin tocar los demás", async () => {
  await seed({ "goalContributions/c-1": manual(40), "goalContributions/c-2": manual(30) });
  await undoGoalContribution(SPACE, "editor", "c-1");
  expect(await read("goalContributions/c-1")).toBeUndefined();
  expect(await read("goalContributions/c-2")).toBeDefined();
  expect(await read("goals/goal-1")).toMatchObject({ status: "active" });
});

test("deshace un aporte por transferencia y la anula; repetirlo no cambia nada", async () => {
  await seed({ "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40) });
  await undoGoalContribution(SPACE, "editor", "c-1");
  expect(await read("goalContributions/c-1")).toBeUndefined();
  const voided = await read("transactions/tx-1");
  expect(voided).toMatchObject({ status: "void", updatedBy: "editor", amountMinor: 40 });

  await expect(undoGoalContribution(SPACE, "editor", "c-1")).resolves.toBeUndefined();
  expect(await read("transactions/tx-1")).toEqual(voided);
});

test("deshace un aporte cuya transferencia ya estaba anulada", async () => {
  await seed({ "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40, { status: "void" }) });
  await undoGoalContribution(SPACE, "editor", "c-1");
  expect(await read("goalContributions/c-1")).toBeUndefined();
  expect(await read("transactions/tx-1")).toMatchObject({ status: "void", updatedBy: OWNER });
});

test.each([
  ["vuelve a activa si ya no llega al objetivo", "completed", 60, "active"],
  ["sigue completada si el resto alcanza", "completed", 100, "completed"],
  ["archivada conserva su estado", "archived", 0, "archived"],
  ["pausada conserva su estado", "paused", 0, "paused"],
])("una meta %s", async (_label, status, rest, expected) => {
  await seed({
    "goals/goal-1": goal({ status }), "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40),
    ...(rest ? { "goalContributions/c-2": manual(rest) } : {}),
    "goalContributions/other-goal": manual(500, { goalId: "goal-2" }),
  });
  await undoGoalContribution(SPACE, "editor", "c-1");
  expect(await read("goalContributions/c-1")).toBeUndefined();
  expect(await read("goals/goal-1")).toMatchObject({ status: expected });
});

test("dos personas a la vez: el mismo aporte se deshace una sola vez", async () => {
  await seed({ "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40) });
  await Promise.all([undoGoalContribution(SPACE, "editor", "c-1"), undoGoalContribution(SPACE, "editor", "c-1")]);
  expect(await read("goalContributions/c-1")).toBeUndefined();
  expect(await read("transactions/tx-1")).toMatchObject({ status: "void" });
});

test("dos aportes deshechos a la vez no dejan completada una meta que ya no llega", async () => {
  await seed({
    "goals/goal-1": goal({ status: "completed" }),
    "goalContributions/c-1": manual(60), "goalContributions/c-2": manual(60), "goalContributions/c-3": manual(60),
  });
  await Promise.all([undoGoalContribution(SPACE, "editor", "c-1"), undoGoalContribution(SPACE, "editor", "c-2")]);
  expect(await read("goals/goal-1")).toMatchObject({ status: "active" });
});

test("anular la transferencia desde Movimientos deshace el aporte", async () => {
  await seed({
    "goals/goal-1": goal({ status: "completed" }), "goalContributions/c-1": byTransfer(100), "transactions/tx-1": transfer(100),
  });
  await expect(getGoalContributionByTransaction(SPACE, "tx-1")).resolves.toMatchObject({ id: "c-1" });
  await updateTransaction(SPACE, "tx-1", "editor", { status: "void" });
  expect(await read("transactions/tx-1")).toMatchObject({ status: "void", updatedBy: "editor" });
  expect(await read("goalContributions/c-1")).toBeUndefined();
  expect(await read("goals/goal-1")).toMatchObject({ status: "active" });
  await expect(getGoalContributionByTransaction(SPACE, "tx-1")).resolves.toBeNull();
});

test("un aporte por transferencia no admite otro importe, pero sí otra nota", async () => {
  await seed({ "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40) });
  await expect(updateTransaction(SPACE, "tx-1", "editor", { amountMinor: 50 })).rejects.toBeInstanceOf(GoalContributionLockedError);
  await updateTransaction(SPACE, "tx-1", "editor", { amountMinor: 40, note: "Quincena" });
  expect(await read("transactions/tx-1")).toMatchObject({ amountMinor: 40, note: "Quincena", status: "posted" });
});

test.each(["viewer", "stranger"])("%s no puede deshacer un aporte", async (uid) => {
  await seed({
    "goalContributions/c-1": manual(40), "goalContributions/c-2": byTransfer(40), "transactions/tx-1": transfer(40),
  });
  signIn(uid);
  for (const id of ["c-1", "c-2"]) {
    await expect(undoGoalContribution(SPACE, uid, id)).rejects.toMatchObject({ code: "permission-denied" });
    await assertFails(deleteDoc(at(`goalContributions/${id}`)));
  }
  expect(await read("goalContributions/c-1")).toBeDefined();
  expect(await read("transactions/tx-1")).toMatchObject({ status: "posted" });
});

test("las reglas no dejan borrar el aporte si su transferencia sigue vigente", async () => {
  await seed({ "goalContributions/c-1": byTransfer(40), "transactions/tx-1": transfer(40), "transactions/tx-2": transfer(40) });
  await assertFails(deleteDoc(at("goalContributions/c-1")));

  const voidPatch = { status: "void", updatedBy: "editor", updatedAt: serverTimestamp() };
  const wrongTransfer = writeBatch(mockDatabase);
  wrongTransfer.delete(at("goalContributions/c-1"));
  wrongTransfer.update(at("transactions/tx-2"), voidPatch);
  await assertFails(wrongTransfer.commit());

  await assertSucceeds(updateDoc(at("transactions/tx-1"), voidPatch));
  await assertSucceeds(deleteDoc(at("goalContributions/c-1")));
});
