import React from "react";
import { FirebaseError } from "firebase/app";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AmountField } from "@/src/components/AmountField";
import { DateTimeField } from "@/src/components/DateTimeField";
import { AppButton } from "@/src/components/AppButton";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { SelectField } from "@/src/components/SelectField";
import { Account } from "@/src/models/Account";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import {
  ImportedExpenseValidationError,
  ImportedTransactionAlreadySavedError,
  listTransactions,
  listTransactionsPage,
  saveImportedTransaction,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { BankAlertReview } from "./BankAlertReview";

let mockUid = "u1";
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: mockUid } }) }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({ listAccounts: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({ listSpaceCategories: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({ listUserSpaceRefs: jest.fn(), getSpace: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  ImportedExpenseValidationError: class extends Error {},
  ImportedTransactionAlreadySavedError: class extends Error {},
  listTransactions: jest.fn(async () => []),
  listTransactionsPage: jest.fn(),
  newImportedExpenseId: jest.fn(),
  saveImportedTransaction: jest.fn(),
}));
const mockNotice = jest.fn();
jest.mock("@/src/components/SuccessNotice", () => ({ useSuccessNotice: () => mockNotice }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const mockedSave = saveImportedTransaction as jest.Mock;
const mockedPage = listTransactionsPage as jest.Mock;
const mockedNewId = jest.requireMock("@/src/data/firebase/repositories/transactionsRepository").newImportedExpenseId as jest.Mock;

const personalSpace: Space = {
  id: "space-1", name: "Personal", type: "personal", baseCurrency: "COP",
  timezone: "America/Bogota", ownerId: "u1", createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"), schemaVersion: 2,
};
const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1", name: "Nequi", type: "wallet", currency: "COP", openingBalanceMinor: 0,
  includeInTotal: true, sortOrder: 0, createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2, ...overrides,
});
const makeCategory = (overrides: Partial<SpaceCategory> = {}): SpaceCategory => ({
  id: "cat-1", name: "Mercado", type: "expense", icon: "cart", color: "#37CAA0",
  createdBy: "u1", createdAt: new Date(), updatedAt: new Date(), schemaVersion: 2, ...overrides,
});
const accounts = [makeAccount(), makeAccount({ id: "acc-2", name: "Bancolombia" })];
const categories = [makeCategory(), makeCategory({ id: "cat-2", name: "Salario", type: "income" })];
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const draft = { civilDate: "2026-12-03", civilTime: "12:12", amountMinor: 48_900, merchant: "Mercado Palma" };

let queryClient: ReturnType<typeof createTestQueryClient>;
const onClose = jest.fn();
const onSaved = jest.fn();
type Tree = ReturnType<typeof renderer.create>;

const flush = async () => { await act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); }); };
const renderReview = async (props: Partial<React.ComponentProps<typeof BankAlertReview>> = {}) => {
  let tree!: Tree;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>
        {withQueryClient(<BankAlertReview draft={draft} onClose={onClose} onSaved={onSaved} {...props} />, queryClient)}
      </SafeAreaProvider>,
    );
  });
  await flush();
  return tree;
};
const select = (tree: Tree, label: string) => tree.root.findAllByType(SelectField).find((field) => field.props.label === label)!;
const amount = (tree: Tree) => tree.root.findByType(AmountField);
const saveButton = (tree: Tree) => tree.root.findAllByType(AppButton)
  .find((entry) => /^(Registrar |Reintentar$)/.test(entry.props.title))!;
const types: Record<string, string> = { Gasto: "expense", Ingreso: "income", Transferencia: "transfer" };
const chooseType = (tree: Tree, title: string) => act(() => tree.root.findByType(SegmentedTabs).props.onChange(types[title]));

beforeEach(() => {
  mockUid = "u1";
  act(() => { resetStore(); seedStore({ activeSpaceId: "space-1" }); });
  queryClient = createTestQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  (listUserSpaceRefs as jest.Mock).mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  (getSpace as jest.Mock).mockReset().mockResolvedValue(personalSpace);
  (listAccounts as jest.Mock).mockReset().mockResolvedValue(accounts);
  (listSpaceCategories as jest.Mock).mockReset().mockResolvedValue(categories);
  jest.mocked(listTransactions).mockReset().mockResolvedValue([]);
  mockedPage.mockReset().mockResolvedValue({ items: [], nextCursor: null });
  mockedSave.mockReset().mockResolvedValue({ id: "attempt-1" });
  mockedNewId.mockReset().mockReturnValue("attempt-1");
  onClose.mockReset();
  onSaved.mockReset();
  mockNotice.mockReset();
});
afterEach(() => queryClient.clear());

it("prellena monto y fecha y deja el tipo sin seleccionar", async () => {
  const tree = await renderReview();
  expect(amount(tree).props.amountMinor).toBe(48_900);
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain("3 dic. 2026");
  expect(text).toContain("12:12 p. m.");
  expect(tree.root.findByType(SegmentedTabs).props.value).toBeUndefined();
  expect(tree.root.findAllByType(SelectField)).toHaveLength(0);
  expect(saveButton(tree).props.disabled).toBe(true);
  act(() => tree.unmount());
});

it("con fractionalCOP deja el monto vacío y muestra la explicación", async () => {
  const tree = await renderReview({ draft: { civilDate: "2026-12-03", amountIssue: "fractionalCOP" } });
  expect(amount(tree).props.amountMinor).toBeNull();
  expect(amount(tree).props.helperText).toContain("centavos");
  act(() => tree.unmount());
});

it("gasto exige cuenta y categoría antes de habilitar Guardar", async () => {
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  expect(saveButton(tree).props.disabled).toBe(true);
  act(() => select(tree, "Pagar desde").props.onChange("acc-1"));
  expect(saveButton(tree).props.disabled).toBe(true);
  act(() => select(tree, "Categoría").props.onChange("cat-1"));
  expect(saveButton(tree).props.disabled).toBe(false);
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave).toHaveBeenCalledWith("space-1", "u1", "attempt-1", expect.objectContaining({
    type: "expense", amountMinor: 48_900, currency: "COP", accountId: "acc-1", categoryId: "cat-1", payee: "Mercado Palma",
  }), expect.any(Function));
  expect(onSaved).toHaveBeenCalledWith("attempt-1");
  act(() => tree.unmount());
});

it("transferencia exige dos cuentas propias distintas", async () => {
  const tree = await renderReview();
  chooseType(tree, "Transferencia");
  act(() => { select(tree, "Desde qué cuenta").props.onChange("acc-1"); select(tree, "Hacia qué cuenta").props.onChange("acc-1"); });
  expect(saveButton(tree).props.disabled).toBe(true);
  expect(select(tree, "Hacia qué cuenta").props.errorText).toBe("Elige dos cuentas distintas.");
  act(() => select(tree, "Hacia qué cuenta").props.onChange("acc-2"));
  expect(saveButton(tree).props.disabled).toBe(false);
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave.mock.calls[0][3]).toMatchObject({ type: "transfer", sourceAccountId: "acc-1", destinationAccountId: "acc-2" });
  act(() => tree.unmount());
});

it("un reintento tras un error reutiliza el mismo attemptId", async () => {
  mockedSave.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({ id: "attempt-1" });
  mockedNewId.mockReturnValueOnce("attempt-1").mockReturnValue("attempt-2");
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(onSaved).not.toHaveBeenCalled();
  expect(saveButton(tree).props.title).toBe("Reintentar");
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave).toHaveBeenCalledTimes(2);
  expect(mockedSave.mock.calls.map((call) => call[2])).toEqual(["attempt-1", "attempt-1"]);
  expect(mockedSave.mock.calls[1][3]).toEqual(mockedSave.mock.calls[0][3]);
  expect(onSaved).toHaveBeenCalledWith("attempt-1");
  act(() => tree.unmount());
});

it("avisa que puede estar registrado y permite Guardar de todos modos", async () => {
  mockedPage.mockResolvedValue({
    items: [{
      id: "tx-1", type: "expense", status: "posted", currency: "COP", amountMinor: 48_900, accountId: "acc-1",
      payee: "mercado palma", occurredAt: new Date("2026-12-03T17:12:00Z"),
    }],
    nextCursor: null,
  });
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  await flush();
  expect(JSON.stringify(tree.toJSON())).toContain("Puede que ya esté registrado");
  expect(saveButton(tree).props.disabled).toBe(false);
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("si cambia el espacio activo se cierra sin guardar", async () => {
  const tree = await renderReview();
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => { seedStore({ activeSpaceId: "space-2" }); });
  await flush();
  expect(onClose).toHaveBeenCalled();
  expect(mockedSave).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  act(() => tree.unmount());
});

it("un error de validación libera el intento y muestra el mensaje", async () => {
  mockedSave.mockRejectedValueOnce(new ImportedExpenseValidationError("Revisa la cuenta y la categoría."));
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(JSON.stringify(tree.toJSON())).toContain("Revisa la cuenta y la categoría.");
  expect(saveButton(tree).props.title).toBe("Registrar gasto");
  act(() => tree.unmount());
});

it("si el borrador ya se registró con otros datos lo da por guardado y lo avisa", async () => {
  mockedSave.mockRejectedValueOnce(new ImportedTransactionAlreadySavedError());
  const tree = await renderReview({ attemptId: "DraftId0123456789abc" });
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith("DraftId0123456789abc");
  expect(mockNotice.mock.calls).toEqual([["Este movimiento ya estaba registrado"]]);
  expect(JSON.stringify(tree.toJSON())).not.toContain("No confirmamos el guardado");
  act(() => tree.unmount());
});

it("un error permanente no bloquea el formulario y conserva el ID de escritura", async () => {
  mockedSave.mockRejectedValueOnce(new Error("network"))
    .mockRejectedValueOnce(new FirebaseError("permission-denied", "denegado"));
  mockedNewId.mockReturnValueOnce("attempt-1").mockReturnValue("attempt-2");
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(amount(tree).props.disabled).toBe(true);
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(saveButton(tree).props.title).toBe("Registrar gasto");
  expect(amount(tree).props.disabled).toBe(false);
  expect(JSON.stringify(tree.toJSON())).toContain("No tienes permiso para guardar este movimiento");
  expect(JSON.stringify(tree.toJSON())).not.toContain("Reintenta");
  // The first try may have reached the server, so an edited save must keep its id.
  act(() => amount(tree).props.onChangeAmount(50_000));
  await flush();
  await act(async () => { await saveButton(tree).props.onPress(); });
  expect(mockedSave.mock.calls.map((call) => call[2])).toEqual(["attempt-1", "attempt-1", "attempt-1"]);
  expect(mockedSave.mock.calls[2][3]).toMatchObject({ amountMinor: 50_000 });
  act(() => tree.unmount());
});

it("si cambia el usuario con el formulario abierto se cierra sin guardar", async () => {
  const tree = await renderReview();
  mockUid = "u2";
  await act(async () => {
    tree.update(
      <SafeAreaProvider initialMetrics={METRICS}>
        {withQueryClient(<BankAlertReview draft={draft} onClose={onClose} onSaved={onSaved} />, queryClient)}
      </SafeAreaProvider>,
    );
  });
  await flush();
  expect(onClose).toHaveBeenCalled();
  expect(mockedSave).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  act(() => tree.unmount());
});

it("abierto fuera de Personal se cierra y no reaparece al volver a Personal", async () => {
  (getSpace as jest.Mock).mockImplementation(async (id: string) => (
    id === "space-1" ? { ...personalSpace, id: "space-1", type: "household" } : { ...personalSpace, id }
  ));
  (listUserSpaceRefs as jest.Mock).mockResolvedValue([
    { spaceId: "space-1", role: "owner" }, { spaceId: "space-2", role: "owner" },
  ]);
  const tree = await renderReview();
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  await act(async () => { seedStore({ activeSpaceId: "space-2" }); });
  await flush();
  expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
  expect(mockedSave).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it("con attemptId del borrador, reabrir tras un guardado confirmado sin consumir reutiliza el mismo ID", async () => {
  const fill = async (tree: Tree) => {
    chooseType(tree, "Gasto");
    act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
    await act(async () => { await saveButton(tree).props.onPress(); });
  };
  mockedSave.mockResolvedValue({ id: "DraftId0123456789abc" });
  // First mount commits; the process dies before the draft is consumed.
  const first = await renderReview({ attemptId: "DraftId0123456789abc" });
  await fill(first);
  act(() => first.unmount());
  // Reopening the same draft writes with the same id, so the repository returns the existing movement.
  const second = await renderReview({ attemptId: "DraftId0123456789abc" });
  await fill(second);
  expect(mockedSave.mock.calls.map((call) => call[2])).toEqual(["DraftId0123456789abc", "DraftId0123456789abc"]);
  expect(mockedNewId).not.toHaveBeenCalled();
  act(() => second.unmount());
});

it("cambiar la fecha guarda el movimiento ese día y conserva la hora detectada", async () => {
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  act(() => { select(tree, "Pagar desde").props.onChange("acc-1"); select(tree, "Categoría").props.onChange("cat-1"); });
  act(() => tree.root.findAllByType(DateTimeField).find((field) => field.props.label === "Fecha")!.props.onChange(new Date("2026-12-05T15:00:00Z")));
  await flush();
  await act(async () => { await saveButton(tree).props.onPress(); });
  // 12:12 p. m. in Bogotá.
  expect(mockedSave.mock.calls[0][3].occurredAt.toISOString()).toBe("2026-12-05T17:12:00.000Z");
  act(() => tree.unmount());
});

it("ofrece la cuenta y la categoría recientes sin elegirlas", async () => {
  jest.mocked(listTransactions).mockResolvedValue([{ type: "expense", status: "posted", accountId: "acc-2", categoryId: "cat-1" }] as never);
  const tree = await renderReview();
  chooseType(tree, "Gasto");
  await flush();
  expect(select(tree, "Pagar desde").props.value).toBeNull();
  act(() => select(tree, "Pagar desde").props.suggestion.onPress());
  expect(select(tree, "Pagar desde").props.value).toBe("acc-2");
  expect(select(tree, "Categoría").props.suggestion.label).toBe("Mercado");
  act(() => tree.unmount());
});
