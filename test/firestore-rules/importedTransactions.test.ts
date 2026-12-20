import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, doc, getDocsFromServer, setDoc } from "firebase/firestore";
import {
  listTransactions,
  newImportedExpenseId,
  saveImportedTransaction,
} from "../../src/data/firebase/repositories/transactionsRepository";
import { calculateAccountBalance } from "../../src/features/accounts/balanceSelector";

jest.mock("../../src/database", () => ({
  get database() { return mockDatabase; },
  auth: { currentUser: { uid: "bank-alert-qa-owner" } },
}));

let mockDatabase: ReturnType<ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"]>;

test("an authenticated import changes balances exactly once per confirmed movement without persisting source data", async () => {
  const { hostname, port } = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("Expected a local Firestore emulator.");
  const testEnv = await initializeTestEnvironment({
    projectId: "demo-easy-expenses-bank-capture",
    firestore: {
      host: hostname,
      port: Number(port),
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
    },
  });
  const uid = "bank-alert-qa-owner";
  const spaceId = `bank-alert-qa-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  mockDatabase = testEnv.authenticatedContext(uid).firestore();
  const occurredAt = new Date("2026-12-03T17:00:00.000Z");
  const shared = { createdAt: occurredAt, updatedAt: occurredAt, schemaVersion: 2 };
  const source = { id: "checking", currency: "COP" as const, openingBalanceMinor: 20_000 };
  const destination = { id: "cash", currency: "COP" as const, openingBalanceMinor: 2_000 };
  const expenses = "groceries";
  const income = "salary";

  try {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const space = doc(context.firestore(), "spaces", spaceId);
      await Promise.all([
        setDoc(space, { ...shared, name: "Personal", type: "personal", baseCurrency: "COP", timezone: "America/Bogota", ownerId: uid }),
        setDoc(doc(space, "members", uid), { role: "owner", displayNameSnapshot: "QA", joinedAt: occurredAt }),
        ...[source, destination].map(({ id, ...account }) => setDoc(doc(space, "accounts", id), {
          ...shared, ...account, createdBy: uid, name: id, type: "wallet", includeInTotal: true, sortOrder: 0,
        })),
        ...([
          [expenses, "expense"], [income, "income"],
        ] as const).map(([id, type]) => setDoc(doc(space, "categories", id), {
          ...shared, createdBy: uid, name: id, type, icon: "restaurant", color: "#FF0000",
        })),
      ]);
    });

    const balances = async () => {
      const movements = await listTransactions(spaceId, undefined, "server");
      return [calculateAccountBalance(source, movements), calculateAccountBalance(destination, movements)];
    };
    const details = { currency: "COP" as const, occurredAt };
    const expense = { ...details, type: "expense" as const, amountMinor: 4_000, accountId: source.id, categoryId: expenses };
    const attemptId = newImportedExpenseId(spaceId);
    const withSourceData = { ...expense, originalText: "synthetic alert", channel: "sms", bankReference: "1234" };
    const retries = await Promise.all([
      saveImportedTransaction(spaceId, uid, attemptId, withSourceData, () => true),
      saveImportedTransaction(spaceId, uid, attemptId, expense, () => true),
    ]);
    expect(retries.map(({ id }) => id)).toEqual([attemptId, attemptId]);
    expect(await balances()).toEqual([16_000, 2_000]);

    await saveImportedTransaction(spaceId, uid, newImportedExpenseId(spaceId), {
      ...details, type: "income", amountMinor: 7_000, accountId: source.id, categoryId: income,
    }, () => true);
    expect(await balances()).toEqual([23_000, 2_000]);

    await saveImportedTransaction(spaceId, uid, newImportedExpenseId(spaceId), {
      ...details, type: "transfer", amountMinor: 3_000, sourceAccountId: source.id, destinationAccountId: destination.id,
    }, () => true);
    expect(await balances()).toEqual([20_000, 5_000]);

    const docs = await getDocsFromServer(collection(mockDatabase, "spaces", spaceId, "transactions"));
    expect(docs.docs.map((entry) => entry.get("type")).sort()).toEqual(["expense", "income", "transfer"]);
    const commonFields = ["amountMinor", "createdAt", "createdBy", "currency", "occurredAt", "schemaVersion", "status", "type", "updatedAt", "updatedBy"];
    docs.forEach((entry) => {
      const references = entry.get("type") === "transfer"
        ? ["destinationAccountId", "sourceAccountId"]
        : ["accountId", "categoryId"];
      expect(Object.keys(entry.data()).sort()).toEqual([...commonFields, ...references].sort());
    });
  } finally {
    await testEnv.cleanup();
  }
});
