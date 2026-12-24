import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
// S-05.7: detalle de transacción v2. Mismo patrón de pruebas que
// CreateTransactionV2/TransactionsListV2 — repositorios mockeados, no los
// hooks; store/QueryClient reales de prueba.

import React from "react";
import { Animated, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { DetailScene } from "@/src/components/DetailScene";
import { ErrorState } from "@/src/components/ErrorState";
import { Skeleton } from "@/src/components/Skeleton";
import { Account } from "@/src/models/Account";
import type { Space } from "@/src/models/Space";
import { getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { deserializeFinanceTransaction, FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { getTransaction, updateTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { undoBillOccurrencePayment } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { getGoalContributionByTransaction } from "@/src/data/firebase/repositories/goalContributionsRepository";
import type { GoalContribution } from "@/src/models/GoalContribution";
import { AppDialog } from "@/src/components/AppDialog";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { useUpdateTransaction } from "@/src/features/transactions/hooks/useUpdateTransaction";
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
  getTransaction: jest.fn(),
  updateTransaction: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  undoBillOccurrencePayment: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/goalContributionsRepository", () => ({
  getGoalContributionByTransaction: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/householdBillsRepository", () => ({
  manageHouseholdBill: jest.fn(),
}));
jest.mock("@/src/data/firebase/householdFunctions", () => ({
  newHouseholdRequestId: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn().mockResolvedValue([{ spaceId: "space-1", role: "editor" }]),
  getSpace: jest.fn().mockResolvedValue({ id: "space-1", type: "household", timezone: "America/Bogota" }),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedGetTransaction = jest.mocked(getTransaction);
const mockedUpdateTransaction = jest.mocked(updateTransaction);
const mockedGetContribution = jest.mocked(getGoalContributionByTransaction);
const mockedUndoBillOccurrencePayment = jest.mocked(undoBillOccurrencePayment);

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
  // El temporizador de limpieza (5 min) mantendría vivo el proceso de Jest.
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(existingCategories);
  mockedGetTransaction.mockReset().mockImplementation(async () => deserializeFinanceTransaction(mockRouteParams.transaction));
  mockedUpdateTransaction.mockReset();
  mockedUndoBillOccurrencePayment.mockReset();
  mockedGetContribution.mockReset().mockResolvedValue(null);
  mockNavigation.navigate.mockReset();
});

afterEach(() => {
  queryClient.clear();
});

const renderScreen = async (extra?: React.ReactNode) => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<>{extra}<TransactionDetailV2 /></>, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

const renderWithEditor = async () => {
  let save!: ReturnType<typeof useUpdateTransaction>["mutateAsync"];
  function Editor() {
    save = useUpdateTransaction().mutateAsync;
    return null;
  }
  const tree = await renderScreen(<Editor />);
  return { tree, save };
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
  act(() => buttonByTitle(tree, "Anular movimiento").props.onPress());
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);
  const setRole = (role: "editor" | "viewer") => {
    queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { id: "space-1", type: "household" }, role }]);
  };
  act(() => setRole("viewer"));
  for (const title of ["Confirmar movimiento", "Editar", "Duplicar", "Anular movimiento"]) expect(buttonByTitle(tree, title)).toBeUndefined();
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
  act(() => setRole("editor"));
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
  expect(JSON.stringify(tree.toJSON())).toContain("Nequi");
  act(() => tree.unmount());
});

describe("TransactionDetailV2 — contenido", () => {
  it("oculta el movimiento anterior al cambiar de espacio con el detalle abierto", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ amountMinor: 12_000 })) };
    const tree = await renderScreen();
    await settle();

    act(() => seedStore({ activeSpaceId: "space-2" }));

    expect(JSON.stringify(tree.toJSON())).not.toContain("12.000");
    expect(buttonByTitle(tree, "Editar")).toBeUndefined();
    expect(mockedGetTransaction).not.toHaveBeenCalledWith("space-2", "tx-1");
    act(() => tree.unmount());
  });

  it("oculta el monto y las acciones si Firestore ya no permite leer el movimiento", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ amountMinor: 12_000 })) };
    const tree = await renderScreen();
    await settle();
    expect(JSON.stringify(tree.toJSON())).toContain("12.000");

    mockedGetTransaction.mockRejectedValue(new FirebaseError("permission-denied", "Acceso retirado"));
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["space", "space-1", "transactions"] });
    });

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    expect(JSON.stringify(tree.toJSON())).not.toContain("12.000");
    expect(buttonByTitle(tree, "Duplicar")).toBeUndefined();
    act(() => tree.unmount());
  });

  it.each([
    ["las cuentas", mockedListAccounts],
    ["el movimiento", mockedGetTransaction],
  ])("si se pierde la conexión al releer %s, conserva el detalle", async (_label, source) => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ amountMinor: 12_000 })) };
    const tree = await renderScreen();
    await settle();
    source.mockRejectedValue(new FirebaseError("unavailable", "offline"));
    await act(async () => { await queryClient.invalidateQueries({ queryKey: ["space", "space-1"] }); });
    await settle();
    expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
    expect(JSON.stringify(tree.toJSON())).toContain("12.000");
    act(() => tree.unmount());
  });

  it("sin red y sin las cuentas dice que falta conexión", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    mockedListAccounts.mockRejectedValue(new FirebaseError("unavailable", "offline"));
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findByType(ErrorState).props.message).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    act(() => tree.unmount());
  });

  it("presenta el movimiento en la escena v2 con Atrás", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();
    const scene = tree.root.findByType(DetailScene);
    expect(scene.props.title).toBe("Detalle del movimiento");
    expect(typeof scene.props.onBack).toBe("function");
    act(() => tree.unmount());
  });
  it("muestra tipo, monto, cuenta, categoría y fecha, sin decir que está publicado ni el autor en un espacio personal", async () => {
    jest.mocked(getSpace).mockResolvedValueOnce({ id: "space-1", type: "personal", timezone: "America/Bogota" } as Space);
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();

    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("Gasto");
    expect(text).not.toContain("Publicad");
    expect(text).not.toContain("Lo registró");
    expect(text).toContain("Nequi");
    expect(text).toContain("Mercado");
    act(() => tree.unmount());
  });

  it("en un Hogar dice quién lo registró", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();
    expect(JSON.stringify(tree.toJSON())).toContain("Lo registró");
    expect(JSON.stringify(tree.toJSON())).toContain("Tú");
    act(() => tree.unmount());
  });

  it("muestra el día y la hora del espacio cuando el movimiento cruza medianoche en UTC", async () => {
    const occurredAt = new Date("2026-12-04T04:59:00Z");
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ occurredAt })) };
    const tree = await renderScreen();
    await settle();

    expect(JSON.stringify(tree.toJSON())).toContain("3 dic. 2026, 11:59 p. m.");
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

  it("una transacción vinculada a un pago programado muestra el vínculo", async () => {
    mockRouteParams = {
      transaction: serializeFinanceTransaction(
        makeTransaction({ billOccurrenceId: "occ-1" })
      ),
    };
    const tree = await renderScreen();
    await settle();

    expect(JSON.stringify(tree.toJSON())).toContain("Un pago programado");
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
    expect(text).toContain("Detalle del movimiento");
    expect(text).not.toContain("Sin cuenta");
    expect(text).not.toContain("Sin categoría");
    act(() => tree.unmount());
  });
});

describe("TransactionDetailV2 - acciones", () => {
  it("tras actualizar un movimiento abierto muestra y reutiliza el monto guardado al editar o duplicar", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ amountMinor: 12_000 })) };
    const { tree, save } = await renderWithEditor();
    await settle();
    expect(JSON.stringify(tree.toJSON())).toContain("12.000");

    mockedUpdateTransaction.mockImplementation(async () => {
      mockedGetTransaction.mockResolvedValue(makeTransaction({ amountMinor: 9_000 }));
      return { id: "tx-1" };
    });
    await act(async () => {
      await save({ transactionId: "tx-1", patch: { amountMinor: 9_000 } });
    });

    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain("9.000");
    expect(text).not.toContain("12.000");
    for (const [title, isEditing] of [["Editar", true], ["Duplicar", false]] as const) {
      act(() => buttonByTitle(tree, title).props.onPress());
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateTransactionV2", expect.objectContaining({
        isEditing,
        transaction: expect.objectContaining({ amountMinor: 9_000 }),
      }));
    }
    act(() => tree.unmount());
  });

  it("invalida el espacio de la escritura si el espacio activo cambia antes de que termine", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const originalKey = queryKeys.transactions("space-1");
    const newKey = queryKeys.transactions("space-2");
    queryClient.setQueryData(originalKey, [makeTransaction()]);
    queryClient.setQueryData(newKey, []);
    let finishWrite!: (value: { id: string }) => void;
    mockedUpdateTransaction.mockImplementation(() => new Promise((resolve) => { finishWrite = resolve; }));
    const { tree, save } = await renderWithEditor();

    let pending!: ReturnType<typeof save>;
    await act(async () => {
      pending = save({ transactionId: "tx-1", patch: { amountMinor: 9_000 } });
    });
    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", { amountMinor: 9_000 });
    act(() => seedStore({ activeSpaceId: "space-2" }));
    await act(async () => {
      finishWrite({ id: "tx-1" });
      await pending;
    });

    expect(queryClient.getQueryState(originalKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(newKey)?.isInvalidated).toBe(false);
    act(() => tree.unmount());
  });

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
    mockedUpdateTransaction.mockImplementation(async () => {
      mockedGetTransaction.mockResolvedValue(makeTransaction({ status: "void" }));
      return { id: "tx-1" };
    });
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction()) };
    const tree = await renderScreen();
    await settle();

    act(() => {
      buttonByTitle(tree, "Anular movimiento").props.onPress();
    });

    expect(mockedUpdateTransaction).not.toHaveBeenCalled();
    expect(JSON.stringify(tree.toJSON())).toContain("10.000");
    expect(JSON.stringify(tree.toJSON())).toContain("ya no contará en tus saldos ni presupuestos. Lo seguirás viendo en Historial.");

    await act(async () => {
      const dialog = tree.root.findByType(ConfirmDialog);
      expect(dialog.props.title).toBe("Anular movimiento");
      dialog.findAllByType(AppButton).find((button) => button.props.title === "Sí, anular")!.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", {
      status: "void",
    });
    // Tras anular, ya no se ofrece "Anular" de nuevo (estado terminal) y
    // "Editar" desaparece.
    expect(tree.root.findAllByType(AppButton).some((b) => b.props.title === "Anular movimiento")).toBe(
      false
    );
    expect(tree.root.findAllByType(AppButton).some((b) => b.props.title === "Editar")).toBe(
      false
    );
    act(() => tree.unmount());
  });

  describe("gasto de un pago programado Personal", () => {
    const confirmVoid = async (tree: ReturnType<typeof renderer.create>) => {
      act(() => buttonByTitle(tree, "Anular movimiento").props.onPress());
      await act(async () => {
        tree.root.findByType(ConfirmDialog).findAllByType(AppButton)
          .find((button) => button.props.title === "Sí, anular")!.props.onPress();
      });
      await settle();
    };

    beforeEach(() => {
      jest.mocked(getSpace).mockResolvedValueOnce({ id: "space-1", type: "personal", timezone: "America/Bogota" } as Space);
      mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ billOccurrenceId: "occ-1" })) };
    });

    it("anularlo deshace también el pago, lo dice al confirmar y actualiza Plan", async () => {
      mockedUndoBillOccurrencePayment.mockImplementation(async () => {
        mockedGetTransaction.mockResolvedValue(makeTransaction({ billOccurrenceId: "occ-1", status: "void" }));
        return { occurrenceId: "occ-1", transactionId: "tx-1" };
      });
      queryClient.setQueryData(queryKeys.billOccurrences("space-1"), []);
      const tree = await renderScreen();
      await settle();

      expect(tree.root.findByType(ConfirmDialog).props.message).toContain("El pago programado volverá a quedar pendiente en Plan.");
      await confirmVoid(tree);

      expect(mockedUndoBillOccurrencePayment).toHaveBeenCalledWith("space-1", "u1", { occurrenceId: "occ-1", transactionId: "tx-1" });
      expect(mockedUpdateTransaction).not.toHaveBeenCalled();
      expect(queryClient.getQueryState(queryKeys.billOccurrences("space-1"))?.isInvalidated).toBe(true);
      expect(buttonByTitle(tree, "Anular movimiento")).toBeUndefined();
      expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
      act(() => tree.unmount());
    });

    it("si no se puede deshacer, no anula el gasto suelto y avisa", async () => {
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
      const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
      mockedUndoBillOccurrencePayment.mockRejectedValue(new Error("sin conexión"));
      const tree = await renderScreen();
      await settle();
      await confirmVoid(tree);

      expect(mockedUpdateTransaction).not.toHaveBeenCalled();
      expect(alert).toHaveBeenCalledWith("No se guardó el cambio", "Revisa tu conexión e inténtalo de nuevo.");
      act(() => tree.unmount());
      alert.mockRestore();
      consoleError.mockRestore();
    });
  });

  describe("transferencia que puede ser un aporte a una meta", () => {
    const IS_CONTRIBUTION = "También se quitará el aporte de la meta.";
    const MAY_BE_CONTRIBUTION = "Si es un aporte a una meta, también se quitará de ella.";
    const transfer = (overrides: Partial<FinanceTransaction> = {}) => makeTransaction({
      type: "transfer", accountId: undefined, categoryId: undefined, sourceAccountId: "acc-1", destinationAccountId: "acc-2", ...overrides,
    });
    const message = async (transaction: FinanceTransaction) => {
      mockRouteParams = { transaction: serializeFinanceTransaction(transaction) };
      const tree = await renderScreen();
      await settle();
      const text = tree.root.findByType(ConfirmDialog).props.message as string;
      act(() => tree.unmount());
      return text;
    };

    it("si lo es, dice que se quita de la meta", async () => {
      mockedGetContribution.mockResolvedValue({ id: "contribution" } as GoalContribution);
      expect(await message(transfer())).toContain(IS_CONTRIBUTION);
      expect(mockedGetContribution).toHaveBeenCalledWith("space-1", "tx-1");
    });

    it("si no lo es, no habla de metas", async () => {
      expect(await message(transfer())).not.toContain("meta");
    });

    it.each([
      ["aún carga", () => mockedGetContribution.mockReturnValue(new Promise(() => {}))],
      ["falló", () => mockedGetContribution.mockRejectedValue(new FirebaseError("unavailable", "offline"))],
    ])("si la consulta %s, no da por hecho que no lo sea", async (_label, arrange) => {
      arrange();
      expect(await message(transfer())).toContain(MAY_BE_CONTRIBUTION);
    });

    it("no gasta lecturas en gastos ni en transferencias anuladas", async () => {
      expect(await message(makeTransaction())).not.toContain("meta");
      await message(transfer({ status: "void" }));
      expect(mockedGetContribution).not.toHaveBeenCalled();
    });

    it("no consulta para quien solo mira", async () => {
      queryClient.setQueryDefaults(queryKeys.spaces("u1"), { staleTime: Infinity });
      queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { id: "space-1", type: "household" }, role: "viewer" }]);
      await message(transfer());
      expect(mockedGetContribution).not.toHaveBeenCalled();
    });
  });

  it("en un espacio compartido el gasto de un pago programado se sigue gestionando desde Plan", async () => {
    mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ billOccurrenceId: "occ-1" })) };
    const tree = await renderScreen();
    await settle();
    expect(buttonByTitle(tree, "Anular movimiento")).toBeUndefined();
    const help = "Para corregir este gasto, ve a Plan › Pagos › Historial y deshaz el pago.";
    expect(JSON.stringify(tree.toJSON())).toContain(help);
    // Quien solo mira no puede hacerlo.
    act(() => { queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { id: "space-1", type: "household" }, role: "viewer" }]); });
    await settle();
    expect(JSON.stringify(tree.toJSON())).not.toContain(help);
    act(() => tree.unmount());
  });

  it('una transacción pendiente ofrece "Confirmar movimiento" y, al tocarlo, pasa a posted sin diálogo', async () => {
    mockedUpdateTransaction.mockImplementation(async () => {
      mockedGetTransaction.mockResolvedValue(makeTransaction({ status: "posted" }));
      return { id: "tx-1" };
    });
    mockRouteParams = {
      transaction: serializeFinanceTransaction(makeTransaction({ status: "pending" })),
    };
    const tree = await renderScreen();
    await settle();

    await act(async () => {
      buttonByTitle(tree, "Confirmar movimiento").props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedUpdateTransaction).toHaveBeenCalledWith("space-1", "tx-1", "u1", {
      status: "posted",
    });
    expect(JSON.stringify(tree.toJSON())).not.toContain("Pendiente");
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
    expect(titles).not.toContain("Anular movimiento");
    expect(JSON.stringify(tree.toJSON())).toContain("Anulado");
    expect(titles).not.toContain("Confirmar movimiento");
    act(() => tree.unmount());
  });
});

it("con los montos ocultos no enseña el del movimiento, pero sí al confirmar que se anula", async () => {
  mockRouteParams = { transaction: serializeFinanceTransaction(makeTransaction({ amountMinor: 12_000 })) };
  const tree = await renderScreen();
  await settle();
  const detail = () => tree.root.findAllByType(Text).map(({ props }) => props.children).filter((text) => typeof text === "string").join("|");
  expect(detail()).toContain("12.000");
  act(() => useHiddenAmounts.setState({ hidden: true }));
  expect(detail()).not.toContain("12.000");
  expect(detail()).toContain("••••••");
  act(() => buttonByTitle(tree, "Anular movimiento").props.onPress());
  expect(tree.root.findByType(ConfirmDialog).props.message).toContain("12.000");
  act(() => tree.unmount());
});
