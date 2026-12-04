// S-05.7: detalle de transacción v2. Mismo patrón de pruebas que
// CreateTransactionV2/TransactionsListV2 — repositorios mockeados, no los
// hooks; store/QueryClient reales de prueba.

import React from "react";
import { Animated } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { DetailScene } from "@/src/components/DetailScene";
import { ErrorState } from "@/src/components/ErrorState";
import { Skeleton } from "@/src/components/Skeleton";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { updateTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import TransactionDetailV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

let mockRouteParams: { transaction: ReturnType<typeof serializeFinanceTransaction> };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  updateTransaction: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn().mockResolvedValue([{ spaceId: "space-1", role: "editor" }]),
  getSpace: jest.fn().mockResolvedValue({ id: "space-1", type: "household" }),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedUpdateTransaction = updateTransaction as jest.Mock;

let loopSpy: jest.SpyInstance;
beforeAll(() => {
  loopSpy = jest.spyOn(Animated, "loop").mockReturnValue({
    start: () => {},
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});
afterAll(() => {
  loopSpy.mockRestore();
});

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

const existingAccounts: Account[] = [makeAccount({ id: "acc-1", name: "Nequi" })];
const existingCategories: SpaceCategory[] = [makeCategory({ id: "cat-1", name: "Mercado" })];

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(existingCategories);
  mockedUpdateTransaction.mockReset();
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<TransactionDetailV2 />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const buttonByTitle = (tree: ReturnType<typeof renderer.create>, title: string) =>
  tree.root.findAllByType(AppButton).find((b) => b.props.title === title)!;

it("cierra la confirmación y retira las acciones si el Editor se convierte en Lector con el detalle abierto", async () => {
  mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ status: "pending" })) };
  const tree = await renderScreen();
  await settle();
  act(() => buttonByTitle(tree, "Anular").props.onPress());
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);
  const setRole = (role: "editor" | "viewer") => {
    queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { id: "space-1", type: "household" }, role }]);
  };
  act(() => setRole("viewer"));
  for (const title of ["Confirmar", "Editar", "Duplicar", "Anular"]) expect(buttonByTitle(tree, title)).toBeUndefined();
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
  act(() => setRole("editor"));
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
  expect(JSON.stringify(tree.toJSON())).toContain("Nequi");
  act(() => tree.unmount());
});

describe("TransactionDetailV2 — contenido", () => {
  it("presenta el movimiento en la escena v2 con Atrás", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();
    const scene = tree.root.findByType(DetailScene);
    expect(scene.props.title).toBe("Detalle de movimiento");
    expect(typeof scene.props.onBack).toBe("function");
    act(() => tree.unmount());
  });
  it("muestra tipo, estado, monto, cuenta, categoría, fecha y autor", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();

    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("Gasto");
    expect(text).toContain("Publicada");
    expect(text).toContain("Nequi");
    expect(text).toContain("Mercado");
    expect(text).toContain("Tú");
    act(() => tree.unmount());
  });

  it('una transferencia muestra "Origen → Destino" y no muestra categoría', async () => {
    mockRouteParams = {
      transaction: serializeFinanceTransaction(
        makeTransaction({
          type: "transfer",
          accountId: undefined,
          categoryId: undefined,
          sourceAccountId: "acc-1",
          destinationAccountId: "acc-1",
        })
      ),
    };
    mockedListAccounts.mockResolvedValue([
      makeAccount({ id: "acc-1", name: "Nequi" }),
    ]);
    const tree = await renderScreen();
    await settle();

    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("Nequi → Nequi");
    expect(text).not.toContain("Categoría");
    act(() => tree.unmount());
  });

  it("una transacción vinculada a una obligación muestra el vínculo", async () => {
    mockRouteParams = {
      transaction: serializeFinanceTransaction(
        makeTransaction({ billOccurrenceId: "occ-1" })
      ),
    };
    const tree = await renderScreen();
    await settle();

    expect(JSON.stringify(tree.toJSON())).toContain("Vinculada a una obligación");
    act(() => tree.unmount());
  });

  it("muestra ErrorState con reintento si falla la carga de cuentas/categorías", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    mockedListAccounts.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("muestra el layout Skeleton mientras las cuentas y categorías siguen cargando", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    mockedListAccounts.mockReturnValue(new Promise<Account[]>(() => {}));
    mockedListSpaceCategories.mockReturnValue(new Promise<SpaceCategory[]>(() => {}));

    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton)).toHaveLength(5);
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("Detalle de movimiento");
    expect(text).not.toContain("Sin cuenta");
    expect(text).not.toContain("Sin categoría");
    act(() => tree.unmount());
  });
});

describe("TransactionDetailV2 — acciones", () => {
  it("Editar navega a CreateTransactionV2 en modo edición con la transacción actual", async () => {
    const transaction = makeTransaction();
    mockRouteParams = { transaction: serializeFinanceTransaction(transaction) };
    const tree = await renderScreen();
    await settle();

    act(() => {
      buttonByTitle(tree, "Editar").props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateTransactionV2", {
      type: "expense",
      isEditing: true,
      transaction: serializeFinanceTransaction(transaction),
    });
    act(() => tree.unmount());
  });

  it("Duplicar navega a CreateTransactionV2 como creación nueva, sin vínculo a la obligación original", async () => {
    const transaction = makeTransaction({ billOccurrenceId: "occ-1" });
    mockRouteParams = { transaction: serializeFinanceTransaction(transaction) };
    const tree = await renderScreen();
    await settle();

    act(() => {
      buttonByTitle(tree, "Duplicar").props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      "CreateTransactionV2",
      expect.objectContaining({ isEditing: false })
    );
    const [, params] = mockNavigation.navigate.mock.calls[0];
    expect(params.transaction.billOccurrenceId).toBeUndefined();
    expect(params.transaction.amountMinor).toBe(10_000);
    act(() => tree.unmount());
  });

  it("Anular pide confirmación y, al confirmar, llama a updateTransaction con status void", async () => {
    mockedUpdateTransaction.mockResolvedValue({ id: "tx-1" });
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();

    act(() => {
      buttonByTitle(tree, "Anular").props.onPress();
    });

    expect(mockedUpdateTransaction).not.toHaveBeenCalled();
    expect(JSON.stringify(tree.toJSON())).toContain("10.000");
    expect(JSON.stringify(tree.toJSON())).toContain("permanecerá en el historial");

    await act(async () => {
      const dialog = tree.root.findByType(ConfirmDialog);
      expect(dialog.props.title).toBe("Anular movimiento");
      dialog.findAllByType(AppButton).find((button) => button.props.title === "Anular")!.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", {
      status: "void",
    });
    // Tras anular, ya no se ofrece "Anular" de nuevo (estado terminal) y
    // "Editar" desaparece.
    expect(tree.root.findAllByType(AppButton).some((b) => b.props.title === "Anular")).toBe(
      false
    );
    expect(tree.root.findAllByType(AppButton).some((b) => b.props.title === "Editar")).toBe(
      false
    );
    act(() => tree.unmount());
  });

  it('una transacción pendiente ofrece "Confirmar" y, al tocarlo, pasa a posted sin diálogo', async () => {
    mockedUpdateTransaction.mockResolvedValue({ id: "tx-1" });
    mockRouteParams = {
      transaction: serializeFinanceTransaction(makeTransaction({ status: "pending" })),
    };
    const tree = await renderScreen();
    await settle();

    await act(async () => {
      buttonByTitle(tree, "Confirmar").props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", {
      status: "posted",
    });
    expect(JSON.stringify(tree.toJSON())).toContain("Publicada");
    act(() => tree.unmount());
  });

  it("una transacción anulada no ofrece Editar ni Anular, solo Duplicar", async () => {
    mockRouteParams = {
      transaction: serializeFinanceTransaction(makeTransaction({ status: "void" })),
    };
    const tree = await renderScreen();
    await settle();

    const titles = tree.root.findAllByType(AppButton).map((b) => b.props.title);
    expect(titles).toContain("Duplicar");
    expect(titles).not.toContain("Editar");
    expect(titles).not.toContain("Anular");
    expect(titles).not.toContain("Confirmar");
    act(() => tree.unmount());
  });
});
