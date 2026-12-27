// S-05.6: lista de transacciones v2. U-05.2: reescrita sobre
// tokens/primitivas (ScreenScaffold/AppTopBar/TextField/FilterChip/
// BottomSheet/SectionList) — mismo patrón de pruebas que
// Accounts/index.test.tsx (U-04.5): repositorios mockeados, no los hooks,
// árbol montado bajo SafeAreaProvider + QueryClient de prueba.

import React from "react";
import { AccessibilityInfo, Animated, Dimensions, Platform, Pressable, SectionList, StyleSheet, Text, TextInput } from "react-native";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { SpaceScreen } from "@/src/features/spaces/ui/SpaceScreen";
import renderer, { act } from "react-test-renderer";
import { ExportMovements } from "@/src/features/export/ExportMovements";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { Timestamp } from "firebase/firestore";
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
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import type { RootStackParamList } from "@/src/navigation";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";
import { useStore } from "@/src/store";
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

jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null }));
const mockNavigation = createNavigationMock();
let mockRouteParams: RootStackParamList["TransactionsListV2"] | BottomTabParamList["Movimientos"];
let mockRouteName: "TransactionsListV2" | "Movimientos";
const loadLogPrefix = "[Movimientos v2] Error de carga ";
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ key: "route-1", name: mockRouteName, params: mockRouteParams }),
  // No navigator here: focused for as long as it is mounted.
  useFocusEffect: (effect: React.EffectCallback) => jest.requireActual("react").useEffect(effect, [effect]),
}));
// The invitation to detect bank movements: off here except in its own test.
let mockInviteAvailable = false;
jest.mock("../../../../modules/bank-alerts", () => ({
  isChannelAvailable: () => mockInviteAvailable,
  isChannelEnabled: () => false,
  installedPushSources: () => ["com.nu.production"],
}));
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true, default: { getItem: async () => null },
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
  mockRouteName = "Movimientos";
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
  mockNavigation.goBack.mockReset();
});

const renderScreen = async (tabBarHeight?: number) => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <ThemeProvider>
          <BottomTabBarHeightContext.Provider value={tabBarHeight}>
            {withQueryClient(<TransactionsListV2 />, queryClient)}
          </BottomTabBarHeightContext.Provider>
        </ThemeProvider>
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

const openAdvancedFilters = (tree: ReturnType<typeof renderer.create>) => {
  const toggle = tree.root.findAllByType(PressableType)
    .find(({ props }) => props.accessibilityLabel?.startsWith("Filtros,"));
  if (toggle && !toggle.props.accessibilityState.expanded) act(() => toggle.props.onPress());
};

const openFilterSheet = async (tree: ReturnType<typeof renderer.create>, testID: string) => {
  if (testID !== "filter-chip-period") openAdvancedFilters(tree);
  await pressChip(tree, testID);
};

const tapOptionByLabel = async (tree: ReturnType<typeof renderer.create>, label: string) => {
  const option = tree.root
    .findAllByType(PressableType)
    .find((node) => node.props.accessibilityLabel === label)!;
  await act(async () => {
    option.props.onPress();
  });
};

it.each([
  [320, 1.5, "owner", true],
  [390, 1, "owner", false],
  [320, 1.5, "viewer", false],
] as const)("reserva el pie de Registrar según ancho %i, escala %s y rol %s", async (width, fontScale, role, docked) => {
  const window = Dimensions.get("window");
  let tree: Awaited<ReturnType<typeof renderScreen>> | undefined;
  try {
    Dimensions.set({ window: { ...window, width, fontScale } });
    mockedListUserSpaceRefs.mockResolvedValue([{ spaceId: personalSpace.id, role }]);
    tree = await renderScreen(64);
    await settle();
    const screen = tree.root.findByType(SpaceScreen);
    expect(Boolean(screen.props.footer)).toBe(docked);
    if (docked || role === "viewer") {
      expect(StyleSheet.flatten(screen.props.style).paddingBottom).toBe(64);
    }
    expect(tree.root.findAllByProps({ accessibilityLabel: "Registrar movimiento" }).length > 0).toBe(role === "owner");
  } finally {
    act(() => tree?.unmount());
    Dimensions.set({ window });
  }
});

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

  it("permite reintentar unavailable sin presentar un resultado vacío", async () => {
    mockRouteName = "TransactionsListV2";
    mockedListTransactionsPage.mockRejectedValueOnce(new FirebaseError("unavailable", "offline"));
    const tree = await renderScreen();
    await settle();

    const error = tree.root.findByType(ErrorState);
    expect(error.props.message).toBe("No pudimos cargar los movimientos. Revisa tu conexión e inténtalo de nuevo.");
    expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
    await act(async () => { error.props.onRetry(); });
    await settle();
    expect(mockedListTransactionsPage).toHaveBeenCalledTimes(2);
    expect(tree.root.findByType(EmptyState)).toBeTruthy();
    act(() => tree.unmount());
  });

  it.each([
    { source: "transactions-page", dev: true },
    { source: "accounts", dev: true },
    { source: "categories", dev: true },
    { source: "transactions-page", dev: false },
  ])("diagnóstico sanitizado de $source solo en dev ($dev)", async ({ source, dev }) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "__DEV__")!;
    Object.defineProperty(globalThis, "__DEV__", { ...descriptor, value: dev });
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const syntheticId = "private-category";
    const rawPayload = `spaces/space-1/${syntheticId}?token=secret`;
    const failure = new FirebaseError("permission-denied", rawPayload);
    mockRouteName = "TransactionsListV2";
    mockRouteParams = { categoryId: syntheticId, period: "thisMonth", type: "expense", status: "posted" };
    const repository = source === "accounts" ? mockedListAccounts :
      source === "categories" ? mockedListSpaceCategories : mockedListTransactionsPage;
    repository.mockRejectedValueOnce(failure);
    const tree = await renderScreen();
    try {
      await settle();
      const diagnostics = () => warn.mock.calls.filter(([line]) => String(line).startsWith(loadLogPrefix));
      const error = tree.root.findByType(ErrorState);
      expect(error.props.message).not.toContain(rawPayload);
      if (dev) {
        expect(diagnostics()).toEqual([[loadLogPrefix + JSON.stringify({
          operation: source,
          code: "permission-denied",
          phase: "getDocs",
          page: "initial",
          transactionsQuery: { hasCategory: true, order: "desc" },
        })]]);
        expect(diagnostics()[0][0]).not.toContain(syntheticId);
      } else {
        expect(diagnostics()).toHaveLength(0);
      }
      await act(async () => { error.props.onRetry(); });
      await settle();
      expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
      expect(repository).toHaveBeenCalledTimes(2);
      expect(diagnostics()).toHaveLength(dev ? 1 : 0);
    } finally {
      act(() => tree.unmount());
      warn.mockRestore();
      Object.defineProperty(globalThis, "__DEV__", descriptor);
    }
  });

  it("también permite exportar al llegar desde Reportes, empezando por ese mes", async () => {
    mockRouteName = "TransactionsListV2";
    mockRouteParams = { categoryId: "cat-1", type: "expense", status: "posted", reportMonth: { periodKey: "2026-06", timezone: "America/Bogota" } };
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findByType(ExportMovements).props.initialMonth).toBe("2026-06");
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

describe("TransactionsListV2 — drill-down por presupuesto", () => {
  it("desde Reportes conserva el título, porque exportar incluye todo, y el mes se lee como fecha", async () => {
    mockedListSpaceCategories.mockResolvedValue([{ id: "cat-1", name: "Mercado", type: "expense" }]);
    mockRouteName = "TransactionsListV2";
    mockRouteParams = { categoryId: "cat-1", type: "expense", reportMonth: { periodKey: "2026-06", timezone: "America/Bogota" } };
    const tree = await renderScreen();
    await settle();
    const texts = tree.root.findAllByType(Text);
    expect(texts.filter(({ props }) => props.accessibilityRole === "header" && props.children === "Historial")).toHaveLength(1);
    expect(texts.some(({ props }) => props.children === "Jun. 2026")).toBe(true);
    act(() => tree.unmount());
  });

  it.each(["TransactionsListV2", "Movimientos"] as const)(
    "muestra un título y solo ofrece Volver en el stack (%s)",
    async (name) => {
      mockRouteName = name;
      const tree = await renderScreen();
      await settle();
      expect(tree.root.findAllByType(Text).filter((node) =>
        node.props.accessibilityRole === "header" && node.props.children === "Historial",
      )).toHaveLength(1);
      const back = tree.root.findAllByType(PressableType).filter((node) =>
        node.props.accessibilityLabel === "Volver" && node.props.accessibilityRole === "button",
      );
      if (name === "TransactionsListV2") {
        expect(back).toHaveLength(1);
        act(() => back[0].props.onPress());
        expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
        expect(mockNavigation.navigate).not.toHaveBeenCalled();
      } else {
        expect(back).toHaveLength(0);
      }
      act(() => tree.unmount());
    },
  );

  it.each([["budgetMonth", undefined], ["budgetMonth", "cat-1"], ["reportMonth", "cat-1"]] as const)(
    "mantiene mes, zona y cursor de %s (categoría %s) sin escribir periodKey",
    async (source, categoryId) => {
      mockRouteName = "TransactionsListV2";
      mockRouteParams = {
        [source]: { periodKey: "2026-07", timezone: "America/Bogota" },
        categoryId,
        type: "expense",
        status: "posted",
      };
      act(() => seedStore({ periodKey: "2026-08" }));
      const occurredAt = new Date("2026-07-01T05:00:00Z");
      const cursor = { occurredAt: Timestamp.fromDate(occurredAt), id: "tx-pending" };
      mockedListTransactionsPage.mockResolvedValueOnce({
        items: [
          makeTransaction({ id: "tx-posted", occurredAt }),
          makeTransaction({ id: "tx-income", occurredAt, type: "income" }),
          makeTransaction({ id: "tx-pending", occurredAt, status: "pending" }),
        ],
        nextCursor: cursor,
      }).mockResolvedValueOnce({
        items: [makeTransaction({ id: "tx-page-2", occurredAt })],
        nextCursor: null,
      });
      const tree = await renderScreen();
      await settle();
      const range = expect.objectContaining({
        categoryId, startAt: occurredAt, endBefore: new Date("2026-08-01T05:00:00Z"),
      });
      expect(mockedListTransactionsPage).toHaveBeenNthCalledWith(1, "space-1", range, 20, undefined);
      expect(useStore.getState().periodKey).toBe("2026-08");
      const list = () => tree.root.findByType(SectionList);
      expect(list().props.sections[0].data.map((item: FinanceTransaction) => item.id)).toEqual(["tx-posted"]);
      act(() => seedStore({ periodKey: "2026-09" }));
      expect(mockedListTransactionsPage).toHaveBeenCalledTimes(1);
      await act(async () => { list().props.onEndReached(); });
      await settle();
      expect(mockedListTransactionsPage).toHaveBeenNthCalledWith(2, "space-1", range, 20, cursor);
      expect(list().props.sections[0].data.map((item: FinanceTransaction) => item.id))
        .toEqual(["tx-posted", "tx-page-2"]);
      await openFilterSheet(tree, "filter-chip-period");
      const allPeriods = tree.root.findAllByType(PressableType).find((node) =>
        node.props.accessibilityRole === "menuitem" && node.props.accessibilityLabel === "Todos",
      )!;
      await act(async () => { allPeriods.props.onPress(); });
      await settle();
      expect(mockedListTransactionsPage).toHaveBeenLastCalledWith("space-1", expect.objectContaining({
        startAt: undefined, endAt: undefined,
      }), 20, undefined);
      expect(useStore.getState().periodKey).toBe("2026-09");
      act(() => tree.unmount());
    },
  );

  it("«Este mes» y «Mes anterior» siguen el calendario aunque Inicio muestre otro mes", async () => {
    act(() => seedStore({ periodKey: "2025-11" }));
    const tree = await renderScreen();
    await settle();
    const now = new Date();
    for (const [label, offset] of [["Este mes", 0], ["Mes anterior", -1]] as const) {
      await openFilterSheet(tree, "filter-chip-period");
      await tapOptionByLabel(tree, label);
      await settle();
      expect(mockedListTransactionsPage).toHaveBeenLastCalledWith("space-1", expect.objectContaining({
        startAt: new Date(now.getFullYear(), now.getMonth() + offset, 1),
      }), 20, undefined);
    }
    act(() => tree.unmount());
  });

  it("desde Inicio abre el mes elegido allí y lo dice, y «Este mes» sigue siendo el actual", async () => {
    mockRouteName = "TransactionsListV2";
    mockRouteParams = { period: "thisMonth", type: "expense", status: "posted" };
    act(() => seedStore({ periodKey: "2025-11" }));
    const tree = await renderScreen();
    await settle();

    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith("space-1", expect.objectContaining({
      startAt: new Date("2025-11-01T05:00:00Z"), endBefore: new Date("2025-12-01T05:00:00Z"),
    }), 20, undefined);
    expect(tree.root.findAllByType(PressableType).some(({ props }) => props.accessibilityLabel === "Periodo: Nov. 2025")).toBe(true);

    await openFilterSheet(tree, "filter-chip-period");
    await tapOptionByLabel(tree, "Este mes");
    await settle();
    const now = new Date();
    expect(mockedListTransactionsPage).toHaveBeenLastCalledWith("space-1", expect.objectContaining({
      startAt: new Date(now.getFullYear(), now.getMonth(), 1),
    }), 20, undefined);
    act(() => tree.unmount());
  });

  it.each([
    { hasFirstMatch: false, hasNextMatch: true, fails: false },
    { hasFirstMatch: false, hasNextMatch: true, fails: true },
    { hasFirstMatch: true, hasNextMatch: true, fails: true },
    { hasFirstMatch: false, hasNextMatch: false, fails: false },
  ])("distingue resultados incompletos y reintenta el cursor ($hasFirstMatch/$hasNextMatch/$fails)",
    async ({ hasFirstMatch, hasNextMatch, fails }) => {
      mockRouteName = "TransactionsListV2";
      mockRouteParams = {
        budgetMonth: { periodKey: "2026-07", timezone: "America/Bogota" },
        type: "expense",
        status: "posted",
      };
      const occurredAt = new Date("2026-07-20T15:00:00Z");
      const cursor = { occurredAt: Timestamp.fromDate(occurredAt), id: "void" };
      const firstIds = hasFirstMatch ? ["first"] : [];
      mockedListTransactionsPage.mockResolvedValueOnce({
        items: [
          ...(hasFirstMatch ? [makeTransaction({ id: "first", occurredAt })] : []),
          makeTransaction({ id: "income", occurredAt, type: "income" }),
          makeTransaction({ id: "void", occurredAt, status: "void" }),
        ],
        nextCursor: cursor,
      });
      if (fails) mockedListTransactionsPage.mockRejectedValueOnce(new FirebaseError("unavailable", "fixture"));
      mockedListTransactionsPage.mockResolvedValueOnce({
        items: [makeTransaction({ id: "second", occurredAt, status: hasNextMatch ? "posted" : "void" })],
        nextCursor: null,
      });

      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      const tree = await renderScreen();
      try {
        await settle();
        const list = () => tree.root.findByType(SectionList);
        const visibleIds = () => list().props.sections.flatMap((section: { data: FinanceTransaction[] }) =>
          section.data.map(({ id }) => id),
        );
        const pressables = () => tree.root.findAllByType(PressableType);
        expect(visibleIds()).toEqual(firstIds);
        if (!hasFirstMatch) {
          expect(list().props.onEndReached).toBeUndefined();
          expect(tree.root.findAllByType(Text).some((node) => node.props.children === "Hay más movimientos por cargar.")).toBe(true);
          expect(pressables().some((node) => node.props.accessibilityLabel?.startsWith("Quitar"))).toBe(false);
        }
        expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
        expect(mockedListTransactionsPage).toHaveBeenCalledTimes(1);
        const loadMore = pressables().find((node) => node.props.accessibilityLabel === "Cargar más movimientos")!;
        await act(async () => { await loadMore.props.onPress(); });

        if (fails) {
          const error = tree.root.findByType(ErrorState);
          expect(error.props.message).toBe("No pudimos cargar más movimientos.");
          expect(list().props.onEndReached).toBeUndefined();
          expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
          expect(visibleIds()).toEqual(firstIds);
          await act(async () => { await error.props.onRetry(); });
        }
        expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
        expect(visibleIds()).toEqual([...firstIds, ...(hasNextMatch ? ["second"] : [])]);
        expect(mockedListTransactionsPage.mock.calls.map((call) => call[3]))
          .toEqual(fails ? [undefined, cursor, cursor] : [undefined, cursor]);
        const diagnostics = warn.mock.calls.filter(([line]) => String(line).startsWith(loadLogPrefix));
        expect(diagnostics).toEqual(fails ? [[loadLogPrefix + JSON.stringify({
          operation: "transactions-page", code: "unavailable", phase: "getDocs", page: "next",
          transactionsQuery: { hasCategory: false, order: "desc" },
        })]] : []);
        if (!hasNextMatch) expect(tree.root.findByType(EmptyState).props.title).toBe("Sin resultados");
      } finally {
        act(() => tree.unmount());
        warn.mockRestore();
      }
    },
  );
});

describe("TransactionsListV2 — datos, agrupación y virtualización", () => {
  it("respeta categoría, periodo, tipo, estado y naturaleza recibidos por navegación en el primer montaje", async () => {
    mockRouteName = "TransactionsListV2";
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
    const buttonByLabel = (label: string) => tree.root.findAllByType(PressableType)
      .find((button) => button.props.accessibilityLabel === label);
    expect(buttonByLabel("Gastos")?.props.accessibilityState.selected).toBe(true);
    expect(buttonByLabel("Periodo: Este mes")).toBeTruthy();
    await act(async () => { buttonByLabel("Filtros, 5 activos")!.props.onPress(); });
    const chips = tree.root.findAllByType(FilterChip);
    expect(chips.find((chip) => chip.props.label === "Categoría: Mercado")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Estado: Registrado")?.props.selected).toBe(true);
    expect(chips.find((chip) => chip.props.label === "Repetición: Gastos del día a día")?.props.selected).toBe(true);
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

  it("el chip de estado filtra las movimientos anulados", async () => {
    const items = [
      makeTransaction({ id: "tx-posted", status: "posted" }),
      makeTransaction({ id: "tx-void", status: "void" }),
    ];
    mockedListTransactionsPage.mockResolvedValue({ items, nextCursor: null });
    const tree = await renderScreen();
    await settle();

    await openFilterSheet(tree, "filter-chip-status");
    await tapOptionByLabel(tree, "Anulado");
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((t) => t.id)
    );
    expect(visibleIds).toEqual(["tx-void"]);
    act(() => tree.unmount());
  });

  it("el chip de naturaleza filtra en el teléfono los gastos del día a día", async () => {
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
    await tapOptionByLabel(tree, "Gastos del día a día");
    await settle();

    const sectionList = tree.root.findByType(SectionList);
    const visibleIds = sectionList.props.sections.flatMap((s: { data: FinanceTransaction[] }) =>
      s.data.map((transaction) => transaction.id)
    );
    expect(visibleIds).toEqual(["tx-variable", "tx-unmarked"]);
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
    openAdvancedFilters(tree);

    expect(
      tree.root.findAllByType(Text).some((t) => t.props.children === "Más recientes primero")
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
      tree.root.findAllByType(Text).some((t) => t.props.children === "Más antiguos primero")
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("'Quitar filtros' resetea cuenta, categoría, periodo, tipo y estado pero no la búsqueda", async () => {
    mockedListTransactionsPage.mockResolvedValue({
      items: [makeTransaction({ type: "income", payee: "Farmacia" })], nextCursor: null,
    });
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
      .find((node) => /^Quitar filtros, \d+ activos$/.test(node.props.accessibilityLabel ?? ""))!;
    act(() => {
      clearButton.props.onPress();
    });
    await settle();

    expect(
      tree.root.findAllByType(TextInput).find((i) => i.props.accessibilityLabel === "Buscar")!.props.value
    ).toBe("farmacia");
    expect(
      tree.root.findAllByType(PressableType).some(
        (node) => /^Quitar filtros, \d+ activos$/.test(node.props.accessibilityLabel ?? "")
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
        .some((t) => t.props.children === "No encontramos «xyz-inexistente».")
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("onEndReached pide la siguiente página con el cursor devuelto", async () => {
    const cursor = { occurredAt: Timestamp.fromDate(new Date("2026-07-01")), id: "tx-20" };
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
      rowTree = renderer.create(
        <ThemeProvider>
          {rowElement}
        </ThemeProvider>
      );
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

  it("una transacción anulada muestra el badge 'Anulado' en su fila", async () => {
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
      rowTree = renderer.create(
        <ThemeProvider>
          {rowElement}
        </ThemeProvider>
      );
    });

    expect(rowTree.root.findAllByType(Text).some((t) => t.props.children === "Anulado")).toBe(true);
    act(() => rowTree.unmount());
    act(() => tree.unmount());
  });
});

// Cierre S-05.6: "prueba con un dataset grande de fixtures sin degradación
// perceptible". U-05.2 mantiene la misma cobertura sobre la pantalla
// completa (ahora agrupando por fecha además de virtualizar).
describe("TransactionsListV2 — aviso de alertas bancarias", () => {
  it("abre «Por revisar» cuando ya conoce el espacio y consume el parámetro de la ruta", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "android");
    mockNavigation.dispatch.mockReset();
    mockRouteParams = { bankAlertTray: "space-1" };
    const tree = await renderScreen();
    await settle();
    await settle();
    expect(tree.root.findAllByType(Text).some((node) => node.props.children === "No hay alertas por revisar.")).toBe(true);
    expect(mockNavigation.dispatch.mock.calls).toEqual([[
      { type: "SET_PARAMS", payload: { params: { bankAlertTray: undefined } }, source: "route-1" },
    ]]);
    act(() => tree.unmount());
    platform.restore();
  });

  it("invita a detectar movimientos en la pestaña, no en la lista abierta desde otra pantalla", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "android");
    mockInviteAvailable = true;
    const invited = async () => {
      const tree = await renderScreen();
      for (let i = 0; i < 6; i++) await settle();
      const found = tree.root.findAllByType(Text)
        .some((node) => node.props.children === "Detecta tus movimientos automáticamente");
      // Beside the list: its own empty state stays as it was.
      expect(tree.root.findAllByType(EmptyState)).toHaveLength(1);
      act(() => tree.unmount());
      return found;
    };
    try {
      expect(await invited()).toBe(true);
      mockRouteName = "TransactionsListV2";
      expect(await invited()).toBe(false);
    } finally {
      mockInviteAvailable = false;
      platform.restore();
    }
  });
});

describe("TransactionsListV2 — invitación a la detección", () => {
  let platform: jest.ReplaceProperty<typeof Platform.OS>;
  let tree: Awaited<ReturnType<typeof renderScreen>>;
  beforeEach(() => {
    platform = jest.replaceProperty(Platform, "OS", "android");
    mockInviteAvailable = true;
    mockedListTransactionsPage.mockResolvedValue({ items: [makeTransaction()], nextCursor: null });
  });
  afterEach(() => {
    act(() => tree.unmount());
    mockInviteAvailable = false;
    platform.restore();
  });
  const open = async () => {
    tree = await renderScreen();
    for (let i = 0; i < 6; i++) await settle();
  };
  const isTitle = (node: { props: Record<string, unknown> }) => node.props.children === "Detecta tus movimientos automáticamente";
  const invited = () => tree.root.findAllByType(Text).some(isTitle);
  const search = () => tree.root.findAllByType(TextInput).find(({ props }) => props.accessibilityLabel === "Buscar")!.props;

  it("aparece dentro de la lista, para que se desplace con los movimientos", async () => {
    await open();
    expect(tree.root.findAllByType(Text).filter(isTitle)).toHaveLength(1);
    expect(tree.root.findByType(SectionList).findAllByType(Text).filter(isTitle)).toHaveLength(1);
  });

  it("no aparece mientras piden abrir la bandeja", async () => {
    mockRouteParams = { bankAlertTray: "space-1" };
    await open();
    expect(invited()).toBe(false);
  });

  it("se oculta con el foco en la búsqueda y con texto, y vuelve al terminar", async () => {
    await open();
    act(() => search().onFocus());
    expect(invited()).toBe(false);
    act(() => search().onChangeText("Mercado"));
    act(() => search().onBlur());
    expect(invited()).toBe(false);
    // At once: it was not mounted again.
    act(() => search().onChangeText(""));
    expect(invited()).toBe(true);
  });

  it("se oculta con un filtro y vuelve al quitarlo", async () => {
    await open();
    await pressChip(tree, "filter-chip-type-expense");
    expect(invited()).toBe(false);
    await pressChip(tree, "filter-chip-type-all");
    expect(invited()).toBe(true);
  });
});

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
