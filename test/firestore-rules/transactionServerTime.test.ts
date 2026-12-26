// Ejecuta los repositorios reales contra las reglas: todo cambio en un movimiento lleva la hora del servidor y aparece al pedir lo cambiado desde entonces.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDocsFromServer, orderBy, query, setDoc, Timestamp, where } from "firebase/firestore";
import { payBillOccurrence, undoBillOccurrencePayment } from "../../src/data/firebase/repositories/billPaymentsRepository";
import { contributeToGoal, undoGoalContribution } from "../../src/data/firebase/repositories/goalContributionsRepository";
import {
  confirmRecurringOccurrence,
  undoRecurringOccurrenceConfirmation,
} from "../../src/data/firebase/repositories/recurringOccurrencePaymentsRepository";
import { createTransaction, updateTransaction } from "../../src/data/firebase/repositories/transactionsRepository";

let mockDatabase: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;
jest.mock("../../src/database", () => ({
  get database() { return mockDatabase; },
  auth: { currentUser: null },
}));
jest.mock("../../src/features/notifications/billOccurrenceNotifications", () => ({
  reconcileBillOccurrenceNotifications: jest.fn().mockResolvedValue(undefined),
}));

const SPACE = "space-1";
const OWNER = "owner";
const OLD = new Date("2026-01-01T12:00:00Z");
const common = { createdBy: OWNER, createdAt: OLD, updatedAt: OLD, schemaVersion: 2 };
const account = (name: string) => ({
  ...common, name, type: "wallet", currency: "COP", openingBalanceMinor: 0, includeInTotal: true, sortOrder: 0,
});
const schedule = { timezone: "America/Bogota", active: true, currency: "COP", categoryId: "cat" };

let testEnv: RulesTestEnvironment;
beforeAll(async () => {
  const { hostname, port } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-easy-expenses-server-time",
    firestore: { host: hostname, port: Number(port), rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
});
beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const documents: Record<string, object> = {
      "members/owner": { role: "owner", displayNameSnapshot: "QA", joinedAt: OLD },
      "accounts/cash": account("Efectivo"), "accounts/savings": account("Ahorros"),
      "categories/cat": { ...common, name: "Casa", type: "expense", icon: "home", color: "#37CAA0" },
      "bills/bill": { ...common, ...schedule, name: "Arriendo", defaultAmountMinor: 10, defaultAccountId: "cash", recurrence: null, reminderOffsetsDays: [] },
      "billOccurrences/due": { ...common, billId: "bill", dueAt: OLD, amountMinor: 10, status: "scheduled" },
      "recurringRules/rule": {
        ...common, ...schedule, type: "expense", amountMinor: 10, accountId: "cash",
        recurrence: { frequency: "monthly", interval: 1, startsAt: OLD, endsAt: null, count: null },
      },
      "recurringOccurrences/due": { ...common, ruleId: "rule", occurredAt: OLD, amountMinor: 10, status: "pending" },
      "goals/goal": { ...common, name: "Viaje", targetAmountMinor: 100, currency: "COP", icon: "flight", color: "#37CAA0", status: "active", linkedAccountId: "savings" },
      "transactions/old": { ...common, type: "expense", status: "posted", amountMinor: 1, currency: "COP", occurredAt: OLD, accountId: "cash", categoryId: "cat", updatedBy: OWNER },
    };
    await setDoc(doc(db, "spaces", SPACE), {
      ...common, name: "Personal", type: "personal", baseCurrency: "COP", timezone: "America/Bogota", ownerId: OWNER,
    });
    for (const [path, data] of Object.entries(documents)) await setDoc(doc(db, "spaces", SPACE, ...path.split("/")), data);
  });
  mockDatabase = testEnv.authenticatedContext(OWNER).firestore();
});
afterAll(() => testEnv.cleanup());

const changedSince = async (since: Timestamp) => {
  const changes = await getDocsFromServer(query(
    collection(mockDatabase, "spaces", SPACE, "transactions"), where("updatedAt", ">", since), orderBy("updatedAt"),
  ));
  return changes.docs.map((document) => ({
    id: document.id, status: document.get("status"), updatedAt: document.get("updatedAt") as Timestamp,
  }));
};

const expense = { type: "expense" as const, amountMinor: 5, currency: "COP" as const, occurredAt: OLD, accountId: "cash", categoryId: "cat" };
const flows: [name: string, create: () => Promise<string | undefined>, undo: (id: string) => Promise<unknown>][] = [
  ["un gasto", async () => (await createTransaction(SPACE, OWNER, expense)).id,
    (id) => updateTransaction(SPACE, id, OWNER, { status: "void" })],
  ["un pago programado", async () => (await payBillOccurrence(SPACE, OWNER, { occurrenceId: "due" })).transactionId,
    () => undoBillOccurrencePayment(SPACE, OWNER, { occurrenceId: "due" })],
  ["un movimiento que se repite", async () => (await confirmRecurringOccurrence(SPACE, OWNER, { occurrenceId: "due" })).transactionId,
    () => undoRecurringOccurrenceConfirmation(SPACE, OWNER, { occurrenceId: "due" })],
];

test.each(flows)("%s llega como cambio al crearlo y al anularlo", async (_name, create, undo) => {
  const id = await create() as string;
  const [created, ...others] = await changedSince(Timestamp.fromDate(OLD));
  expect(others).toEqual([]);
  expect(created).toMatchObject({ id, status: "posted" });
  await undo(id);
  await expect(changedSince(created.updatedAt)).resolves.toEqual([expect.objectContaining({ id, status: "void" })]);
});

test("un aporte por transferencia llega como cambio al crearlo y al deshacerlo", async () => {
  const { contributionId, transactionId } = await contributeToGoal(SPACE, OWNER, {
    goalId: "goal", source: "transfer", sourceAccountId: "cash", amountMinor: 5, occurredAt: OLD,
  });
  const [created] = await changedSince(Timestamp.fromDate(OLD));
  expect(created).toMatchObject({ id: transactionId, status: "posted" });
  await undoGoalContribution(SPACE, OWNER, contributionId);
  await expect(changedSince(created.updatedAt)).resolves.toEqual([expect.objectContaining({ id: transactionId, status: "void" })]);
});

test("lo devuelto al crear lleva una fecha, no el marcador del servidor", async () => {
  expect((await createTransaction(SPACE, OWNER, expense)).updatedAt).toBeInstanceOf(Date);
});
