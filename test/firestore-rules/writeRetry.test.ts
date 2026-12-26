// Repositorios reales contra las reglas: reintentar un guardado sin confirmar no duplica ni se rechaza.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { disableNetwork, doc, enableNetwork, setDoc } from "firebase/firestore";
import { UnconfirmedWriteError } from "../../src/data/firebase/documentAccess";
import { createAccount, listAccounts } from "../../src/data/firebase/repositories/accountsRepository";
import { listBillOccurrences } from "../../src/data/firebase/repositories/billOccurrencesRepository";
import { payBillOccurrence, undoBillOccurrencePayment } from "../../src/data/firebase/repositories/billPaymentsRepository";
import { createBillWithFirstOccurrence } from "../../src/data/firebase/repositories/billsRepository";
import { createBudget, listBudgets, updateBudget } from "../../src/data/firebase/repositories/budgetsRepository";
import { contributeToGoal, listGoalContributions, undoGoalContribution } from "../../src/data/firebase/repositories/goalContributionsRepository";
import { createGoal, deleteGoal, getGoal, listGoals } from "../../src/data/firebase/repositories/goalsRepository";
import { createSpaceCategory, listSpaceCategories } from "../../src/data/firebase/repositories/spaceCategoriesRepository";
import { createTransaction, listTransactions, updateTransaction } from "../../src/data/firebase/repositories/transactionsRepository";
import { GoalContributionAlreadySavedError } from "../../src/features/goals/goalInvariants";

let mockDatabase: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;
jest.mock("../../src/database", () => ({
  get database() { return mockDatabase; },
  auth: { currentUser: null },
}));

const SPACE = "space-1";
const OWNER = "owner";
const NOW = new Date("2026-12-24T15:00:00Z");
const account = { name: "Nequi", type: "wallet" as const, currency: "COP" as const, openingBalanceMinor: 10, includeInTotal: true, sortOrder: 1 };
let testEnv: RulesTestEnvironment;
let mockBeforeBatch: (() => void) | undefined;
jest.mock("firebase/firestore", () => {
  const actual = jest.requireActual<typeof import("firebase/firestore")>("firebase/firestore");
  return { ...actual, writeBatch: (database: Parameters<typeof actual.writeBatch>[0]) => { mockBeforeBatch?.(); return actual.writeBatch(database); } };
});
// El recordatorio usa módulos nativos; aquí solo importan los documentos.
jest.mock("../../src/features/notifications/billOccurrenceNotifications", () => ({ reconcileBillOccurrenceNotifications: async () => {} }));

beforeAll(async () => {
  const { hostname, port } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-easy-expenses-write-retry",
    firestore: { host: hostname, port: Number(port), rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
});
beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "spaces", SPACE), {
      name: "Personal", type: "personal", ownerId: OWNER, baseCurrency: "COP", timezone: "America/Bogota",
      createdAt: NOW, updatedAt: NOW, schemaVersion: 2,
    });
    await setDoc(doc(db, "spaces", SPACE, "members", OWNER), { role: "owner", displayNameSnapshot: "Ana", joinedAt: NOW });
  });
  mockDatabase = testEnv.authenticatedContext(OWNER).firestore();
});
afterAll(() => testEnv.cleanup());

it("sin red avisa a los 15 s; al volver, el primer envío y el reintento dejan una sola cuenta", async () => {
  await listAccounts(SPACE);
  await disableNetwork(mockDatabase);
  const attempt = {};
  await expect(listAccounts(SPACE)).rejects.toMatchObject({ code: "unavailable" });
  await expect(createAccount(SPACE, OWNER, { ...account, attempt })).rejects.toBeInstanceOf(UnconfirmedWriteError);

  const retry = createAccount(SPACE, OWNER, { ...account, name: "Nequi personal", attempt });
  await enableNetwork(mockDatabase);
  const saved = await retry;
  await expect(listAccounts(SPACE)).resolves.toEqual([expect.objectContaining({ id: saved.id, name: "Nequi personal" })]);
});

it("las reglas aceptan repetir una categoría y una meta ya guardadas, y borrar dos veces", async () => {
  const category = { name: "Mercado", type: "expense" as const, icon: "cart", color: "#37CAA0", attempt: {} };
  await createSpaceCategory(SPACE, OWNER, category);
  await createSpaceCategory(SPACE, OWNER, category);
  await expect(listSpaceCategories(SPACE)).resolves.toHaveLength(1);

  const goal = { name: "Viaje", targetAmountMinor: 100, currency: "COP" as const, targetDate: null, icon: "flight", color: "#37CAA0", attempt: {} };
  const { id } = await createGoal(SPACE, OWNER, goal);
  await createGoal(SPACE, OWNER, goal);
  await expect(listGoals(SPACE)).resolves.toHaveLength(1);
  await deleteGoal(SPACE, id);
  await deleteGoal(SPACE, id);
  await expect(listGoals(SPACE)).resolves.toEqual([]);
});

const budget = { periodKey: "2026-12", scope: "total" as const, limitMinor: 100, currency: "COP" as const };

it("reintentar un presupuesto ya guardado solo corrige su límite", async () => {
  const attempt = {};
  await createBudget(SPACE, OWNER, { ...budget, attempt });
  await createBudget(SPACE, OWNER, { ...budget, limitMinor: 200, attempt });
  await expect(listBudgets(SPACE)).resolves.toEqual([expect.objectContaining({ id: "2026-12_total", limitMinor: 200 })]);
});

it("dos dispositivos crean el presupuesto del mismo mes: queda el primero y el segundo no lo pisa", async () => {
  const phone = mockDatabase;
  const tablet = testEnv.authenticatedContext(OWNER).firestore();
  await listBudgets(SPACE);
  await disableNetwork(phone);
  // El teléfono escribe sin red: la escritura queda en cola.
  const { ref, late } = queueBudget(phone, 300);
  mockDatabase = tablet;
  await createBudget(SPACE, OWNER, { ...budget, limitMinor: 500, attempt: {} });
  await enableNetwork(phone);
  await expect(late).rejects.toMatchObject({ code: "permission-denied" });

  mockDatabase = phone;
  await expect(createBudget(SPACE, OWNER, { ...budget, limitMinor: 300, attempt: { createdAt: NOW } })).rejects.toThrow(/Ya existe/);
  await expect(listBudgets(SPACE)).resolves.toEqual([expect.objectContaining({ id: ref.id, limitMinor: 500 })]);
  await updateBudget(SPACE, ref.id, { limitMinor: 600 });
  await expect(listBudgets(SPACE)).resolves.toEqual([expect.objectContaining({ limitMinor: 600 })]);
});

function queueBudget(database: typeof mockDatabase, limitMinor: number) {
  const ref = doc(database, "spaces", SPACE, "budgets", "2026-12_total");
  const late = setDoc(ref, { ...budget, limitMinor, repeatsMonthly: false, createdBy: OWNER, createdAt: NOW, updatedAt: NOW, schemaVersion: 2 });
  late.catch(() => {});
  return { ref, late };
}

it("reintentar un gasto ya guardado lo corrige sin duplicarlo, también al quitar la repetición", async () => {
  const [{ id: accountId }, { id: categoryId }] = await Promise.all([
    createAccount(SPACE, OWNER, account),
    createSpaceCategory(SPACE, OWNER, { name: "Mercado", type: "expense", icon: "cart", color: "#37CAA0" }),
  ]);
  const expense = { type: "expense" as const, amountMinor: 10, currency: "COP" as const, occurredAt: NOW, accountId, categoryId, attempt: {} };
  await createTransaction(SPACE, OWNER, { ...expense, costNature: "fixed", note: "Pan", payee: "Tienda" });
  await expect(createTransaction(SPACE, OWNER, expense)).rejects.toMatchObject({ code: "permission-denied" });
  await createTransaction(SPACE, OWNER, { ...expense, amountMinor: 20, costNature: "variable" });
  const [saved, ...others] = await listTransactions(SPACE);
  expect(others).toEqual([]);
  expect(saved).toMatchObject({ amountMinor: 20, costNature: "variable" });
  expect(saved.note).toBeUndefined();
});

it("reintentar un aporte ya guardado no mueve el dinero dos veces, aunque completara la meta", async () => {
  const [{ id: source }, { id: destination }] = [await createAccount(SPACE, OWNER, account), await createAccount(SPACE, OWNER, { ...account, name: "Ahorros" })];
  const { id: goalId } = await createGoal(SPACE, OWNER, {
    name: "Viaje", targetAmountMinor: 100, currency: "COP", targetDate: null, linkedAccountId: destination, icon: "flight", color: "#37CAA0",
  });
  const contribution = { goalId, source: "transfer" as const, sourceAccountId: source, amountMinor: 100, occurredAt: NOW, attempt: {} };
  const first = await contributeToGoal(SPACE, OWNER, contribution);
  await expect(getGoal(SPACE, goalId)).resolves.toMatchObject({ status: "completed" });

  await expect(contributeToGoal(SPACE, OWNER, contribution)).resolves.toEqual(first);
  await expect(contributeToGoal(SPACE, OWNER, { ...contribution, amountMinor: 50 })).rejects.toBeInstanceOf(GoalContributionAlreadySavedError);
  await expect(listGoalContributions(SPACE)).resolves.toHaveLength(1);
  await expect(listTransactions(SPACE)).resolves.toHaveLength(1);

  await undoGoalContribution(SPACE, OWNER, first.contributionId);
  await undoGoalContribution(SPACE, OWNER, first.contributionId);
  await expect(getGoal(SPACE, goalId)).resolves.toMatchObject({ status: "active" });
  await expect(listTransactions(SPACE)).resolves.toEqual([expect.objectContaining({ status: "void" })]);
});

async function scheduledPayment() {
  const { id: accountId } = await createAccount(SPACE, OWNER, account);
  const { id: categoryId } = await createSpaceCategory(SPACE, OWNER, { name: "Hogar", type: "expense", icon: "home", color: "#37CAA0" });
  const { occurrence } = await createBillWithFirstOccurrence(SPACE, OWNER, {
    dueAt: NOW, attempt: {},
    bill: { name: "Arriendo", defaultAmountMinor: 800, currency: "COP", categoryId, defaultAccountId: accountId, recurrence: null, reminderOffsetsDays: [], timezone: "America/Bogota" },
  });
  return { occurrenceId: occurrence.id, accountId };
}

const cutNetwork = (database: typeof mockDatabase) => { mockBeforeBatch = () => { mockBeforeBatch = undefined; void disableNetwork(database); }; };

it("pagar y deshacer sin red: queda en cola, y reintentar no registra otro gasto", async () => {
  const { occurrenceId } = await scheduledPayment();
  const pay = () => payBillOccurrence(SPACE, OWNER, { occurrenceId });
  cutNetwork(mockDatabase);
  await expect(pay()).rejects.toBeInstanceOf(UnconfirmedWriteError);
  await expect(pay()).rejects.toBeInstanceOf(UnconfirmedWriteError);
  await enableNetwork(mockDatabase);
  const { transactionId } = await pay();
  await expect(listTransactions(SPACE)).resolves.toEqual([expect.objectContaining({ id: transactionId, status: "posted" })]);

  const undo = () => undoBillOccurrencePayment(SPACE, OWNER, { occurrenceId, transactionId });
  cutNetwork(mockDatabase);
  await expect(undo()).rejects.toBeInstanceOf(UnconfirmedWriteError);
  await enableNetwork(mockDatabase);
  await undo();
  await expect(listTransactions(SPACE)).resolves.toEqual([expect.objectContaining({ id: transactionId, status: "void" })]);
  await expect(listBillOccurrences(SPACE)).resolves.toEqual([expect.objectContaining({ status: "scheduled", linkedTransactionId: null })]);
}, 90_000);

it("si otro dispositivo pagó la cuota mientras tanto, el pago en cola se rechaza entero", async () => {
  const { occurrenceId } = await scheduledPayment();
  const phone = mockDatabase;
  cutNetwork(phone);
  await expect(payBillOccurrence(SPACE, OWNER, { occurrenceId })).rejects.toBeInstanceOf(UnconfirmedWriteError);
  mockDatabase = testEnv.authenticatedContext(OWNER).firestore();
  const paid = await payBillOccurrence(SPACE, OWNER, { occurrenceId });
  mockDatabase = phone;
  await enableNetwork(phone);
  await expect(payBillOccurrence(SPACE, OWNER, { occurrenceId })).resolves.toEqual(paid);
  await expect(listTransactions(SPACE)).resolves.toEqual([expect.objectContaining({ id: paid.transactionId })]);
}, 60_000);

it("editar el gasto de un pago programado deja igual su cuota", async () => {
  const { occurrenceId, accountId } = await scheduledPayment();
  const { transactionId } = await payBillOccurrence(SPACE, OWNER, { occurrenceId });
  const { id: other } = await createAccount(SPACE, OWNER, { ...account, name: "Banco" });
  await updateTransaction(SPACE, transactionId, OWNER, { amountMinor: 900, occurredAt: NOW, accountId: other });
  expect(other).not.toBe(accountId);
  await expect(listTransactions(SPACE)).resolves.toEqual([expect.objectContaining({ amountMinor: 900, occurredAt: NOW, accountId: other })]);
  await expect(listBillOccurrences(SPACE)).resolves.toEqual([
    expect.objectContaining({ status: "paid", amountMinor: 900, paidAt: NOW, paidFromAccountId: other, linkedTransactionId: transactionId }),
  ]);
});

it("control: sin conservar la fecha de creación, el reintento se rechaza", async () => {
  const attempt = {};
  const { id } = await createAccount(SPACE, OWNER, { ...account, attempt });
  await expect(createAccount(SPACE, OWNER, { ...account, attempt: { id } })).rejects.toMatchObject({ code: "permission-denied" });
});
