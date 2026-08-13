// S-05.6: lista de transacciones v2. Mismo patrón de pruebas que
// CreateTransactionV2.test.tsx (S-05.5) — repositorios mockeados, no los
// hooks; store/QueryClient reales de prueba.

import React from "react";
import renderer, { act } from "react-test-renderer";
import { FlatList } from "react-native";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppComboBox } from "@/src/components/Inputs/AppComboBox";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import { ErrorState } from "@/src/components/ErrorState";
import { EmptyState } from "@/src/components/EmptyState";
import Skeleton from "@/src/components/Skeleton";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { listTransactionsPage } from "@/src/data/firebase/repositories/transactionsRepository";
import TransactionsListV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactionsPage: jest.fn(),
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo documentado en
// Accounts/index.test.tsx y CreateTransactionV2/index.test.tsx): sin
// mockearlos, arrastran src/database y su AsyncStorage nativo.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListTransactionsPage = listTransactionsPage as jest.Mock;

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1",
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

const makeCategory = (overrides: Partial<SpaceCategory> = {}): SpaceCategory => ({
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-01"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const emptyPage = { items: [], nextCursor: null };

const existingAccounts: Account[] = [
  makeAccount({ id: "acc-1", name: "Nequi" }),
  makeAccount({ id: "acc-2", name: "Bancolombia" }),
];
const existingCategories: SpaceCategory[] = [
  makeCategory({ id: "cat-1", name: "Mercado", type: "expense" }),
  makeCategory({ id: "cat-2", name: "Salario", type: "income" }),
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(existingCategories);
  mockedListTransactionsPage.mockReset().mockResolvedValue(emptyPage);
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<TransactionsListV2 />, queryClient));
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const comboByLabel = (tree: ReturnType<typeof renderer.create>, label: string) =>
  tree.root.findAllByType(AppComboBox).find((c) => c.props.label === label)!;

describe("TransactionsListV2 — estados de carga", () => {
  it("muestra skeleton mientras cargan cuentas, categorías y transacciones", async () => {
    mockedListAccounts.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("muestra ErrorState con reintento si falla la carga de cuentas", async () => {
    mockedListAccounts.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('sin movimientos muestra "Aún no tienes movimientos."', async () => {
    const tree = await renderScreen();
    await settle();

    const empty = tree.root.findAllByType(EmptyState);
    expect(empty).toHaveLength(1);
    expect(empty[0].props.title).toBe("Aún no tienes movimientos.");
    act(() => tree.unmount());
  });
});

describe("TransactionsListV2 — datos y lista virtualizada", () => {
  it("pasa los movimientos devueltos como data de la FlatList con ids estables", async () => {
    const items = [
      makeTransaction({ id: "tx-1" }),
      makeTransaction({ id: "tx-2", type: "income", categoryId: "cat-2" }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const flatList = tree.root.findByType(FlatList);
    expect(flatList.props.data).toHaveLength(2);
    expect(flatList.props.keyExtractor(items[0])).toBe("tx-1");
    act(() => tree.unmount());
  });

  it("la búsqueda filtra client-side sin volver a llamar al repositorio", async () => {
    const items = [
      makeTransaction({ id: "tx-1", payee: "Éxito" }),
      makeTransaction({ id: "tx-2", payee: "Farmacia" }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const callsBefore = mockedListTransactionsPage.mock.calls.length;
    const searchInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Buscar")!;
    act(() => {
      searchInput.props.onChangeText("farmacia");
    });
    await settle();

    const flatList = tree.root.findByType(FlatList);
    expect(flatList.props.data).toHaveLength(1);
    expect(flatList.props.data[0].id).toBe("tx-2");
    expect(mockedListTransactionsPage.mock.calls.length).toBe(callsBefore);
    act(() => tree.unmount());
  });

  it("el filtro de cuenta pide una página nueva filtrada por accountId", async () => {
    const tree = await renderScreen();
    await settle();

    act(() => {
      comboByLabel(tree, "Cuenta").props.onSelect({ label: "Bancolombia", value: "acc-2" });
    });
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-1",
      expect.objectContaining({ accountId: "acc-2" }),
      expect.any(Number),
      undefined
    );
    act(() => tree.unmount());
  });

  it("onEndReached pide la siguiente página con el cursor devuelto", async () => {
    const cursor = { occurredAt: new Date("2026-07-01"), id: "tx-20" };
    mockedListTransactionsPage.mockResolvedValueOnce({
      items: [makeTransaction({ id: "tx-1" })],
      nextCursor: cursor,
    });
    const tree = await renderScreen();
    await settle();

    mockedListTransactionsPage.mockResolvedValueOnce({
      items: [makeTransaction({ id: "tx-2" })],
      nextCursor: null,
    });
    const flatList = tree.root.findByType(FlatList);
    await act(async () => {
      flatList.props.onEndReached({ distanceFromEnd: 10 });
      await Promise.resolve();
      await Promise.resolve();
    });
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-1",
      expect.anything(),
      expect.any(Number),
      cursor
    );
    const flatListAfter = tree.root.findByType(FlatList);
    expect(flatListAfter.props.data).toHaveLength(2);
    act(() => tree.unmount());
  });

  it("tocar una fila navega a CreateTransactionV2 en modo edición", async () => {
    const transaction = makeTransaction({ id: "tx-1" });
    mockedListTransactionsPage.mockResolvedValue({ items: [transaction], nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const flatList = tree.root.findByType(FlatList);
    const rowElement = flatList.props.renderItem({
      item: transaction,
      index: 0,
      separators: { highlight: jest.fn(), unhighlight: jest.fn(), updateProps: jest.fn() },
    });
    let rowTree!: ReturnType<typeof renderer.create>;
    act(() => {
      rowTree = renderer.create(rowElement);
    });
    const pressable = rowTree.root.findAllByProps({ accessibilityRole: "button" })[0];
    act(() => {
      pressable.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateTransactionV2", {
      type: "expense",
      isEditing: true,
      transaction: serializeFinanceTransaction(transaction),
    });
    act(() => {
      rowTree.unmount();
      tree.unmount();
    });
  });
});

// Cierre S-05.6: "prueba con un dataset grande de fixtures sin degradación
// perceptible". La correctitud del filtro de búsqueda sobre 5000 elementos
// ya se cubre en transactionListFilters.test.ts (dominio, sin overhead de
// renderizado); aquí se cubre que la pantalla completa acepta y virtualiza
// una página grande sin romper ids estables ni bloquear el render.
describe("TransactionsListV2 — dataset grande", () => {
  it("renderiza 200 movimientos con ids únicos sin romper la virtualización", async () => {
    const items = Array.from({ length: 200 }, (_, i) =>
      makeTransaction({ id: `tx-${i}`, occurredAt: new Date(2026, 0, 1 + i) })
    );
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });

    const tree = await renderScreen();
    await settle();

    const flatList = tree.root.findByType(FlatList);
    expect(flatList.props.data).toHaveLength(200);
    const keys = flatList.props.data.map((item: FinanceTransaction) =>
      flatList.props.keyExtractor(item)
    );
    expect(new Set(keys).size).toBe(200);
    act(() => tree.unmount());
  });
});
