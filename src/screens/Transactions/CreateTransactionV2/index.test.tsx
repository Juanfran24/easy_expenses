import React from "react";
import { Alert, StyleSheet } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { DateAndTimeFields } from "@/src/components/DateTimeField/DateAndTimeFields";
import { TextField } from "@/src/components/TextField";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { ErrorState } from "@/src/components/ErrorState";
import { Account } from "@/src/models/Account";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { FinanceTransaction, SerializedFinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { getSpaceCategory, listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { createTransaction, listTransactions, updateTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { createRecurringRule } from "@/src/data/firebase/repositories/recurringRulesRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import CreateTransactionV2 from "./index";

const mockNavigation = createNavigationMock();
let beforeRemoveListener: ((event: any) => void) | undefined;
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));

type RouteParams = { accountId?: string; type?: "income" | "expense" | "transfer"; isEditing?: boolean; transaction?: SerializedFinanceTransaction };
let mockRouteParams: RouteParams | undefined = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
  usePreventRemove: (dirty: boolean, callback: typeof beforeRemoveListener) => {
    beforeRemoveListener = (event) => {
      if (!dirty) return;
      event.preventDefault();
      callback?.(event);
    };
  },
}));
jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({ listAccounts: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({ listSpaceCategories: jest.fn(), getSpaceCategory: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({ listTransactions: jest.fn(), createTransaction: jest.fn(), updateTransaction: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/recurringRulesRepository", () => ({ createRecurringRule: jest.fn() }));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({ listUserSpaceRefs: jest.fn(), getSpace: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;
const mockedCreateTransaction = createTransaction as jest.Mock;
const mockedUpdateTransaction = updateTransaction as jest.Mock;
const mockedCreateRecurringRule = createRecurringRule as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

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
const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1", type: "expense", status: "posted", amountMinor: 10_000, currency: "COP",
  occurredAt: new Date("2026-08-01"), accountId: "acc-1", categoryId: "cat-1", createdBy: "u1",
  updatedBy: "u1", createdAt: new Date("2026-08-01"), updatedAt: new Date("2026-08-01"), schemaVersion: 2, ...overrides,
});
const accounts = [makeAccount(), makeAccount({ id: "acc-2", name: "Bancolombia" })];
const categories = [makeCategory(), makeCategory({ id: "cat-2", name: "Salario", type: "income" })];
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

let queryClient: ReturnType<typeof createTestQueryClient>;
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  mockRouteParams = {};
  act(() => { resetStore(); seedStore({ activeSpaceId: "space-1" }); });
  queryClient = createTestQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockedListAccounts.mockReset().mockResolvedValue(accounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(categories);
  mockedGetSpaceCategory.mockReset();
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedCreateTransaction.mockReset().mockResolvedValue({ id: "tx-new" });
  mockedUpdateTransaction.mockReset().mockResolvedValue({ id: "tx-1" });
  mockedCreateRecurringRule.mockReset().mockResolvedValue({ id: "rule-1" });
  mockNavigation.goBack.mockReset();
  mockNavigation.dispatch.mockReset();
  beforeRemoveListener = undefined;
  (mockNavigation.addListener as jest.Mock).mockReset().mockImplementation((event: string, callback: (event: any) => void) => {
    if (event === "beforeRemove") beforeRemoveListener = callback;
    return jest.fn();
  });
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(() => {
  queryClient.clear();
  alertSpy.mockRestore();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>{withQueryClient(<CreateTransactionV2 />, queryClient)}</SafeAreaProvider>,
    );
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
};
const select = (tree: ReturnType<typeof renderer.create>, label: string) =>
  tree.root.findAllByType(SelectField).find((field) => field.props.label === label)!;
const amount = (tree: ReturnType<typeof renderer.create>) => tree.root.findByType(AmountField);
const submit = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(AppButton).find((button) => ["Registrar gasto", "Registrar ingreso", "Registrar transferencia", "Guardar cambios"].includes(button.props.title))!;

it("mantiene Registrar gasto en un pie fijo que deja ver el fondo y reserva espacio inferior", async () => {
  const tree = await renderScreen();
  const scaffold = tree.root.findByType(ScreenScaffold);
  expect(scaffold.props.footer.props.title).toBe("Registrar gasto");
  expect(StyleSheet.flatten(scaffold.props.footerStyle)).toMatchObject({
    backgroundColor: "transparent",
    paddingBottom: 24,
  });
  act(() => tree.unmount());
});

it("desactiva Guardar cuando el Editor pasa a Lector con la edición abierta", async () => {
  mockRouteParams = { isEditing: true, transaction: serializeFinanceTransaction(makeTransaction()) };
  const tree = await renderScreen();
  act(() => {
    queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { ...personalSpace, type: "household" }, role: "viewer" }]);
  });
  expect(submit(tree).props.disabled).toBe(true);
  await act(async () => { await submit(tree).props.onPress(); });
  expect(mockedUpdateTransaction).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
const chooseType = (tree: ReturnType<typeof renderer.create>, value: string) =>
  tree.root.find((node) => node.props.testID === `transaction-type-${value}` && typeof node.props.onPress === "function").props.onPress();
const validExpense = (tree: ReturnType<typeof renderer.create>) => {
  amount(tree).props.onChangeAmount(50_000);
  select(tree, "Pagar desde").props.onChange("acc-1");
  select(tree, "Categoría").props.onChange("cat-1");
};

describe("CreateTransactionV2 — creación", () => {
  it("abre el alta v2 desde el vacío y consume la categoría nueva sin perder el borrador", async () => {
    mockedListSpaceCategories.mockResolvedValue([]);
    const tree = await renderScreen();
    act(() => { amount(tree).props.onChangeAmount(50_000); select(tree, "Pagar desde").props.onChange("acc-1"); });
    act(() => select(tree, "Categoría").props.footerAction.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateCategory", { spaceId: "space-1", type: "expense", lockType: true });

    await act(async () => { queryClient.setQueryData(queryKeys.spaceCategories("space-1"), [categories[0]]); });
    expect(select(tree, "Categoría").props.options).toEqual([{ label: "Mercado", value: "cat-1" }]);
    expect(amount(tree).props.amountMinor).toBe(50_000);
    expect(select(tree, "Pagar desde").props.value).toBe("acc-1");
    expect(select(tree, "Categoría").props.footerAction.label).toBe("Crear categoría");
    act(() => tree.unmount());
  });

  it("por defecto abre en gasto y muestra error de categoría sin alert global", async () => {
    const tree = await renderScreen();
    act(() => { amount(tree).props.onChangeAmount(50_000); select(tree, "Pagar desde").props.onChange("acc-1"); });
    await act(async () => submit(tree).props.onPress());
    expect(select(tree, "Categoría").props.errorText).toBe("Selecciona una categoría.");
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalledWith("Error", "Selecciona una categoría.");
    act(() => tree.unmount());
  });

  it("rechaza monto cero con error inline", async () => {
    const tree = await renderScreen();
    await act(async () => submit(tree).props.onPress());
    expect(amount(tree).props.errorText).toBe("El monto debe ser un valor mayor que cero.");
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("crea gasto con monto canónico y moneda del espacio", async () => {
    const tree = await renderScreen();
    act(() => validExpense(tree));
    await act(async () => submit(tree).props.onPress());
    expect(mockedCreateTransaction).toHaveBeenCalledWith("space-1", "u1", expect.objectContaining({ type: "expense", amountMinor: 50_000, currency: "COP", accountId: "acc-1", categoryId: "cat-1" }));
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("desde una cuenta empieza con ella, también si se elige transferir", async () => {
    mockRouteParams = { accountId: "acc-1" };
    const tree = await renderScreen();
    act(() => chooseType(tree, "transfer"));
    expect(select(tree, "Desde qué cuenta").props.value).toBe("acc-1");
    act(() => tree.unmount());
  });

  it("transferencia oculta categoría y recurrencia", async () => {
    const tree = await renderScreen();
    act(() => chooseType(tree, "transfer"));
    expect(tree.root.findAllByType(SelectField).some((field) => field.props.label === "Categoría")).toBe(false);
    expect(tree.root.findAllByType(AppSwitch)).toHaveLength(0);
    expect(select(tree, "Desde qué cuenta")).toBeTruthy();
    expect(select(tree, "Hacia qué cuenta")).toBeTruthy();
    act(() => tree.unmount());
  });

  it("rechaza transferencia con cuentas iguales mediante error del destino", async () => {
    const tree = await renderScreen();
    act(() => chooseType(tree, "transfer"));
    act(() => {
      amount(tree).props.onChangeAmount(50_000);
      select(tree, "Desde qué cuenta").props.onChange("acc-1"); select(tree, "Hacia qué cuenta").props.onChange("acc-1");
    });
    await act(async () => submit(tree).props.onPress());
    expect(select(tree, "Hacia qué cuenta").props.errorText).toContain("deben ser distintas");
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("crea transferencia válida sin accountId ni categoryId", async () => {
    const tree = await renderScreen();
    act(() => chooseType(tree, "transfer"));
    act(() => {
      amount(tree).props.onChangeAmount(15_000);
      select(tree, "Desde qué cuenta").props.onChange("acc-1"); select(tree, "Hacia qué cuenta").props.onChange("acc-2");
    });
    await act(async () => submit(tree).props.onPress());
    const payload = mockedCreateTransaction.mock.calls[0][2];
    expect(payload).toEqual(expect.objectContaining({ type: "transfer", sourceAccountId: "acc-1", destinationAccountId: "acc-2" }));
    expect(payload.accountId).toBeUndefined();
    expect(payload.categoryId).toBeUndefined();
    act(() => tree.unmount());
  });

  it("no aplica la sugerencia reciente hasta que se toca", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction({ accountId: "acc-2" })]);
    const tree = await renderScreen();
    expect(select(tree, "Pagar desde").props.value).toBe("");
    act(() => tree.root.findByProps({ accessibilityLabel: "Usar reciente: Bancolombia" }).props.onPress());
    expect(select(tree, "Pagar desde").props.value).toBe("acc-2");
    act(() => tree.unmount());
  });

  it("renderiza juntos los errores de cuenta y categoría", async () => {
    const tree = await renderScreen();
    act(() => amount(tree).props.onChangeAmount(50_000));
    await act(async () => submit(tree).props.onPress());
    expect(select(tree, "Pagar desde").props.errorText).toBeTruthy();
    expect(select(tree, "Categoría").props.errorText).toBeTruthy();
    act(() => tree.unmount());
  });
});

describe("CreateTransactionV2 — recurrencia", () => {
  it("el switch revela y oculta los campos recurrentes", async () => {
    const tree = await renderScreen();
    const toggle = tree.root.findByType(AppSwitch);
    expect(tree.root.findAllByType(SelectField).some((field) => field.props.label === "Frecuencia")).toBe(false);
    act(() => toggle.props.onValueChange(true));
    expect(select(tree, "Frecuencia")).toBeTruthy();
    expect(select(tree, "Día de la semana")).toBeTruthy();
    act(() => tree.root.findByType(AppSwitch).props.onValueChange(false));
    expect(tree.root.findAllByType(SelectField).some((field) => field.props.label === "Frecuencia")).toBe(false);
    act(() => tree.unmount());
  });

  it("crea la regla con startsAt posterior cuando el ancla coincide con hoy", async () => {
    const tree = await renderScreen();
    const fixedNow = new Date("2026-08-16T15:00:00.000Z");
    act(() => {
      validExpense(tree);
      tree.root.findByType(DateAndTimeFields).props.onChange(fixedNow);
      tree.root.findByType(AppSwitch).props.onValueChange(true);
    });
    act(() => select(tree, "Día de la semana").props.onChange("0"));
    await act(async () => submit(tree).props.onPress());
    expect(mockedCreateRecurringRule).toHaveBeenCalledWith("space-1", "u1", expect.objectContaining({ type: "expense", amountMinor: 50_000, recurrence: expect.objectContaining({ frequency: "weekly", weekday: 0 }) }));
    const recurrence = mockedCreateRecurringRule.mock.calls[0][2].recurrence;
    expect(recurrence.startsAt.toISOString()).not.toBe("2026-08-16T15:00:00.000Z");
    expect(recurrence.startsAt).toEqual(new Date("2026-08-23T15:00:00.000Z"));
    act(() => tree.unmount());
  });

  it("si falla la regla conserva el éxito de la transacción y vuelve", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    mockedCreateRecurringRule.mockRejectedValue(new Error("rule failed"));
    const tree = await renderScreen();
    act(() => { validExpense(tree); tree.root.findByType(AppSwitch).props.onValueChange(true); });
    await act(async () => submit(tree).props.onPress());
    expect(mockedCreateTransaction).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith("Transaccion guardada", expect.stringContaining("no se pudo crear la regla recurrente"));
    expect(mockNavigation.goBack).toHaveBeenCalled();
    consoleSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("CreateTransactionV2 — navegación y edición", () => {
  const editingTransaction: SerializedFinanceTransaction = {
    id: "tx-1", type: "expense", status: "posted", amountMinor: 20_000, currency: "COP",
    occurredAt: new Date("2026-08-01").toISOString(), accountId: "acc-1", categoryId: "cat-1",
    note: "Nota original", createdBy: "u1", updatedBy: "u1", createdAt: new Date("2026-08-01").toISOString(),
    updatedAt: new Date("2026-08-01").toISOString(), schemaVersion: 2,
  };

  it("formulario sucio confirma antes de salir", async () => {
    const tree = await renderScreen();
    act(() => amount(tree).props.onChangeAmount(10_000));
    const event = { preventDefault: jest.fn(), data: { action: { type: "GO_BACK" } } };
    act(() => beforeRemoveListener!(event));
    expect(event.preventDefault).toHaveBeenCalled();
    const discard = () => tree.root.findByType(ConfirmDialog);
    expect(discard().props.visible).toBe(true);
    act(() => discard().props.onCancel());
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    expect(amount(tree).props.amountMinor).toBe(10_000);
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    act(() => beforeRemoveListener!(event));
    act(() => discard().props.onConfirm());
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(event.data.action);
    act(() => tree.unmount());
  });

  it("no pide confirmación al restaurar el monto inicial", async () => {
    const tree = await renderScreen();
    act(() => amount(tree).props.onChangeAmount(10_000));
    act(() => amount(tree).props.onChangeAmount(null));
    const event = { preventDefault: jest.fn(), data: { action: { type: "GO_BACK" } } };
    act(() => beforeRemoveListener!(event));
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(ConfirmDialog)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("después de guardar no bloquea la salida programática", async () => {
    const tree = await renderScreen();
    act(() => validExpense(tree));
    await act(async () => submit(tree).props.onPress());
    const event = { preventDefault: jest.fn(), data: { action: { type: "GO_BACK" } } };
    act(() => beforeRemoveListener!(event));
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect((Alert.alert as jest.Mock).mock.calls.some((call) => call[0] === "Descartar cambios")).toBe(false);
    act(() => tree.unmount());
  });

  it("edición precarga valores, bloquea tipo y oculta recurrencia", async () => {
    mockRouteParams = { isEditing: true, transaction: editingTransaction };
    const tree = await renderScreen();
    expect(tree.root.findAllByProps({ testID: "transaction-type-expense" })).toHaveLength(0);
    expect(tree.root.findAllByType(AppSwitch)).toHaveLength(0);
    expect(tree.root.findAllByType(TextField).find((field) => field.props.label === "Nota")?.props.value).toBe("Nota original");
    act(() => tree.unmount());
  });

  it("edición llama updateTransaction y no createTransaction", async () => {
    mockRouteParams = { isEditing: true, transaction: editingTransaction };
    const tree = await renderScreen();
    act(() => tree.root.findAllByType(TextField).find((field) => field.props.label === "Nota")!.props.onChangeText("Nota editada"));
    await act(async () => submit(tree).props.onPress());
    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", expect.objectContaining({ note: "Nota editada", accountId: "acc-1", categoryId: "cat-1" }));
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe("CreateTransactionV2 — estados de datos", () => {
  it("muestra ErrorState con reintento", async () => {
    mockedListAccounts.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("sin categorías muestra el placeholder vacío", async () => {
    mockedListSpaceCategories.mockResolvedValue([]);
    const tree = await renderScreen();
    expect(select(tree, "Categoría").props.placeholder).toBe("No hay categorías todavía");
    act(() => tree.unmount());
  });

  it("durante carga de cuentas muestra el placeholder correspondiente", async () => {
    mockedListAccounts.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();
    expect(select(tree, "Pagar desde").props.placeholder).toBe("Cargando cuentas...");
    act(() => tree.unmount());
  });
});
