// S-05.6: lista de transacciones v2. U-05.2: reescrita sobre
// tokens/primitivas (ScreenScaffold/AppTopBar/TextField/FilterChip/
// BottomSheet/SectionList) — mismo patrón de pruebas que
// Accounts/index.test.tsx (U-04.5): repositorios mockeados, no los hooks,
// árbol montado bajo SafeAreaProvider + QueryClient de prueba.

import React from "react";
import { AccessibilityInfo, Animated, Pressable, SectionList, Text, TextInput } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { ErrorState } from "@/src/components/ErrorState";
import { EmptyState } from "@/src/components/EmptyState";
import { FilterChip } from "@/src/components/FilterChip";
import Skeleton from "@/src/components/Skeleton";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { Space, SpaceRef } from "@/src/models/Space";
import { FinanceTransaction, serializeFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { listTransactionsPage } from "@/src/data/firebase/repositories/transactionsRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import TransactionsListV2 from "./index";

let timingSpy: jest.SpyInstance;
let loopSpy: jest.SpyInstance;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  loopSpy = jest.spyOn(Animated, "loop").mockReturnValue({
    start: () => {},
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "setAccessibilityFocus").mockImplementation(() => {});
});

afterAll(() => {
  timingSpy.mockRestore();
  loopSpy.mockRestore();
  jest.restoreAllMocks();
});

jest.setTimeout(15000);

const mockNavigation = createNavigationMock();
let mockRouteParams:
  | {
      categoryId?: string;
      period?: "all" | "thisMonth" | "lastMonth" | "last30Days";
      type?: "all" | "income" | "expense" | "transfer";
      status?: "all" | "pending" | "posted" | "void";
      costNature?: "all" | "fixed" | "variable";
    }
  | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));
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
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
// AppTopBar ahora monta SpaceSwitcher (useActiveSpace) y el FAB
// (SpeedFabView) monta useDataVersion — ambos leen repositorios reales que,
// sin mockear, arrastrarían src/database (Firebase + AsyncStorage nativo).
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn().mockResolvedValue(null),
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo documentado en
// Accounts/index.test.tsx y CreateTransactionV2/index.test.tsx).
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListTransactionsPage = listTransactionsPage as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

const personalSpace: Space = {
  id: "space-1",
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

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
  occurredAt: new Date("2026-08-01T15:00:00Z"),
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

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockRouteParams = undefined;
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(existingCategories);
  mockedListTransactionsPage.mockReset().mockResolvedValue(emptyPage);
  mockedListUserSpaceRefs
    .mockReset()
    .mockResolvedValue([{ spaceId: "space-1", role: "owner" } as SpaceRef]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<TransactionsListV2 />, queryClient)}
      </SafeAreaProvider>
    );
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

// `FilterSheetChip` reenvía `testID` tanto a sí mismo como al `FilterChip`
// interno (y este, a su propio `Pressable`) — varios test instances
// distintos comparten el mismo `testID`, así que hay que quedarse con el
// único que realmente expone `onPress` como función.
const pressChip = async (tree: ReturnType<typeof renderer.create>, testID: string) => {
  await act(async () => {
    const match = tree.root
      .findAllByProps({ testID })
      .find((node) => typeof node.props.onPress === "function")!;
    match.props.onPress();
  });
};

const openFilterSheet = pressChip;

const tapOptionByLabel = async (tree: ReturnType<typeof renderer.create>, label: string) => {
  const option = tree.root
    .findAllByType(PressableType)
    .find((node) => node.props.accessibilityLabel === label)!;
  await act(async () => {
    option.props.onPress();
  });
};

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

describe("TransactionsListV2 — datos, agrupación y virtualización", () => {
  it("respeta categoría, periodo, tipo, estado y naturaleza recibidos por navegación en el primer montaje", async () => {
    mockRouteParams = {
      categoryId: "cat-1",
      period: "thisMonth",
      type: "expense",
      status: "posted",
      costNature: "variable",
    };
    const tree = await renderScreen();
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-1",
      expect.objectContaining({ categoryId: "cat-1" }),
      expect.any(Number),
      undefined
    );
    const chips = tree.root.findAllByType(FilterChip);
    expect(chips.find((chip) => chip.props.label === "Gastos")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Periodo: Este mes")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Categoría: Mercado")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Estado: Publicada")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Naturaleza: Variable")?.props.selected).toBe(true);
    act(() => tree.unmount());
  });

  it("agrupa los movimientos por fecha en secciones, con ids de fila estables", async () => {
    const items = [
      makeTransaction({ id: "tx-1", occurredAt: new Date("2026-08-01T15:00:00Z") }),
      makeTransaction({ id: "tx-2", type: "income", categoryId: "cat-2", occurredAt: new Date("2026-08-01T20:00:00Z") }),
      makeTransaction({ id: "tx-3", occurredAt: new Date("2026-07-31T15:00:00Z") }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    expect(sectionList.props.sections).toHaveLength(2);
    expect(sectionList.props.sections[0].data.map((t: FinanceTransaction) => t.id)).toEqual([
      "tx-1",
      "tx-2",
    ]);
    expect(sectionList.props.keyExtractor(items[0])).toBe("tx-1");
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
    const searchInput = tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!;
    act(() => {
      searchInput.props.onChangeText("farmacia");
    });
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((t) => t.id)
    );
    expect(visibleIds).toEqual(["tx-2"]);
    expect(mockedListTransactionsPage.mock.calls.length).toBe(callsBefore);
    act(() => tree.unmount());
  });

  it("el segmento de tipo filtra client-side por Ingresos/Gastos/Transferencias", async () => {
    const items = [
      makeTransaction({ id: "tx-expense", type: "expense" }),
      makeTransaction({ id: "tx-income", type: "income" }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const callsBefore = mockedListTransactionsPage.mock.calls.length;
    await pressChip(tree, "filter-chip-type-income");
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((t) => t.id)
    );
    expect(visibleIds).toEqual(["tx-income"]);
    expect(mockedListTransactionsPage.mock.calls.length).toBe(callsBefore);
    act(() => tree.unmount());
  });

  it("el chip de estado filtra las transacciones anuladas", async () => {
    const items = [
      makeTransaction({ id: "tx-posted", status: "posted" }),
      makeTransaction({ id: "tx-void", status: "void" }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-status");
    await tapOptionByLabel(tree, "Anulada");
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((t) => t.id)
    );
    expect(visibleIds).toEqual(["tx-void"]);
    act(() => tree.unmount());
  });

  it("el chip de naturaleza filtra client-side los gastos variables", async () => {
    const items = [
      makeTransaction({ id: "tx-variable", costNature: "variable" }),
      makeTransaction({ id: "tx-fixed", costNature: "fixed" }),
      makeTransaction({ id: "tx-unmarked", costNature: undefined }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const callsBefore = mockedListTransactionsPage.mock.calls.length;
    await openFilterSheet(tree, "filter-chip-costnature");
    await tapOptionByLabel(tree, "Variable");
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((transaction) => transaction.id)
    );
    expect(visibleIds).toEqual(["tx-variable"]);
    expect(mockedListTransactionsPage.mock.calls.length).toBe(callsBefore);
    act(() => tree.unmount());
  });

  it("el filtro de cuenta pide una página nueva filtrada por accountId", async () => {
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-account");
    await tapOptionByLabel(tree, "Bancolombia");
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-1",
      expect.objectContaining({ accountId: "acc-2" }),
      expect.any(Number),
      undefined
    );
    act(() => tree.unmount());
  });

  // Anexo §8.4: "el filtro persiste solo dentro del espacio... correspondiente".
  // Sin este reset, un accountId elegido en un espacio seguiría activo (y
  // silenciosamente sin resultados) tras cambiar de espacio con
  // SpaceSwitcher sin desmontar la pantalla.
  it("cambiar de espacio activo limpia cuenta, categoría, periodo, tipo, estado, orden y búsqueda", async () => {
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-account");
    await tapOptionByLabel(tree, "Bancolombia");
    await settle();
    const searchInput = tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!;
    act(() => searchInput.props.onChangeText("farmacia"));
    await settle();

    await act(async () => {
      seedStore({ activeSpaceId: "space-2" });
    });
    await settle();

    expect(
      tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!.props
        .value
    ).toBe("");
    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-2",
      expect.objectContaining({ accountId: undefined }),
      expect.any(Number),
      undefined
    );
    act(() => tree.unmount());
  });

  it("el toggle de orden vuelve a pedir la lista con order 'asc' y cambia su etiqueta", async () => {
    const tree = await renderScreen();
    await settle();

    expect(
      tree.root.findAllByType(Text).some((t) => t.props.children === "Más recientes")
    ).toBe(true);

    await pressChip(tree, "filter-chip-order");
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith(
      "space-1",
      expect.objectContaining({ order: "asc" }),
      expect.any(Number),
      undefined
    );
    expect(
      tree.root.findAllByType(Text).some((t) => t.props.children === "Más antiguas")
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("'Limpiar' resetea cuenta, categoría, periodo, tipo y estado pero no la búsqueda", async () => {
    const tree = await renderScreen();
    await settle();

    await pressChip(tree, "filter-chip-type-income");
    await settle();
    const searchInput = tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!;
    act(() => {
      searchInput.props.onChangeText("farmacia");
    });
    await settle();

    const clearButton = tree.root
      .findAllByType(PressableType)
      .find((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Limpiar"))!;
    act(() => {
      clearButton.props.onPress();
    });
    await settle();

    expect(
      tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!.props.value
    ).toBe("farmacia");
    expect(
      tree.root.findAllByType(PressableType).some(
        (node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Limpiar")
      )
    ).toBe(false);
    act(() => tree.unmount());
  });

  // Anexo §8.4/ficha U-05.5: "habilitar búsqueda si hay más de doce
  // opciones" — con solo dos cuentas (existingAccounts) el sheet de
  // "Cuenta" no debe mostrar buscador.
  it("el sheet de cuenta no muestra buscador con doce opciones o menos", async () => {
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-account");
    await settle();

    expect(
      tree.root.findAllByType(TextInput).some((i) => i.props.accessibilityLabel === "Buscar cuenta")
    ).toBe(false);
    act(() => tree.unmount());
  });

  it("el sheet de cuenta muestra buscador y filtra opciones con más de doce cuentas", async () => {
    const manyAccounts = Array.from({ length: 13 }, (_, i) =>
      makeAccount({ id: `acc-many-${i}`, name: `Cuenta ${i}` })
    );
    mockedListAccounts.mockResolvedValue(manyAccounts);
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-account");
    await settle();

    const searchInput = tree.root
      .findAllByType(TextInput)
      .find((i) => i.props.accessibilityLabel === "Buscar cuenta")!;
    expect(searchInput).toBeDefined();

    act(() => {
      searchInput.props.onChangeText("Cuenta 7");
    });
    await settle();

    expect(
      tree.root.findAllByType(PressableType).some((n) => n.props.accessibilityLabel === "Cuenta 7")
    ).toBe(true);
    expect(
      tree.root.findAllByType(PressableType).some((n) => n.props.accessibilityLabel === "Cuenta 0")
    ).toBe(false);
    act(() => tree.unmount());
  });

  it("buscar dentro del sheet sin coincidencias muestra un mensaje comprensible, no una lista vacía muda", async () => {
    const manyAccounts = Array.from({ length: 13 }, (_, i) =>
      makeAccount({ id: `acc-many-${i}`, name: `Cuenta ${i}` })
    );
    mockedListAccounts.mockResolvedValue(manyAccounts);
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-account");
    await settle();

    const searchInput = tree.root
      .findAllByType(TextInput)
      .find((i) => i.props.accessibilityLabel === "Buscar cuenta")!;
    act(() => {
      searchInput.props.onChangeText("xyz-inexistente");
    });
    await settle();

    expect(
      tree.root
        .findAllByType(Text)
        .some((t) => t.props.children === 'No se encontraron resultados para "xyz-inexistente".')
    ).toBe(true);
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
    const sectionList = tree.root.findByType(SectionList);
    await act(async () => {
      sectionList.props.onEndReached({ distanceFromEnd: 10 });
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
    const sectionListAfter = tree.root.findByType(SectionList);
    const visibleIds = sectionListAfter.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((t) => t.id)
    );
    expect(visibleIds).toHaveLength(2);
    act(() => tree.unmount());
  });

  it("tocar una fila navega al detalle (TransactionDetailV2), no directo a editar", async () => {
    const transaction = makeTransaction({ id: "tx-1" });
    mockedListTransactionsPage.mockResolvedValue({ items: [transaction], nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const rowElement = sectionList.props.renderItem({
      item: transaction,
      index: 0,
      section: sectionList.props.sections[0],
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

    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionDetailV2", {
      transaction: serializeFinanceTransaction(transaction),
    });
    act(() => {
      rowTree.unmount();
      tree.unmount();
    });
  });

  it("una transacción anulada muestra el badge 'Anulada' en su fila", async () => {
    const transaction = makeTransaction({ id: "tx-void", status: "void" });
    mockedListTransactionsPage.mockResolvedValue({ items: [transaction], nextCursor: null });
    const tree = await renderScreen();
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const rowElement = sectionList.props.renderItem({
      item: transaction,
      index: 0,
      section: sectionList.props.sections[0],
      separators: { highlight: jest.fn(), unhighlight: jest.fn(), updateProps: jest.fn() },
    });
    let rowTree!: ReturnType<typeof renderer.create>;
    act(() => {
      rowTree = renderer.create(rowElement);
    });

    expect(rowTree.root.findAllByType(Text).some((t) => t.props.children === "Anulada")).toBe(true);
    act(() => rowTree.unmount());
    act(() => tree.unmount());
  });
});

// Cierre S-05.6: "prueba con un dataset grande de fixtures sin degradación
// perceptible". U-05.2 mantiene la misma cobertura sobre la pantalla
// completa (ahora agrupando por fecha además de virtualizar).
describe("TransactionsListV2 — dataset grande", () => {
  it("renderiza 200 movimientos con ids únicos sin romper la virtualización ni la agrupación", async () => {
    const items = Array.from({ length: 200 }, (_, i) =>
      makeTransaction({ id: `tx-${i}`, occurredAt: new Date(Date.UTC(2026, 0, 1 + i, 15)) })
    );
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });

    const tree = await renderScreen();
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const allItems = sectionList.props.sections.flatMap(
      (s: { data: FinanceTransaction[] }) => s.data
    );
    expect(allItems).toHaveLength(200);
    const keys = allItems.map((item: FinanceTransaction) => sectionList.props.keyExtractor(item));
    expect(new Set(keys).size).toBe(200);
    act(() => tree.unmount());
  });
});
