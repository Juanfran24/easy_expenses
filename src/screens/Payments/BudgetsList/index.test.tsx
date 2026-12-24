import React from "react";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { ScrollView } from "react-native";
import { PlanAddButton } from "../PlanAddButton";
import { PlanEmptyState } from "../PlanEmptyState";
import { AppButton } from "@/src/components/AppButton";
import BudgetCard from "@/src/components/BudgetCard";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { listBudgets } from "@/src/data/firebase/repositories/budgetsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { Budget, serializeBudget } from "@/src/models/Budget";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { useStore } from "@/src/store";
import { createNavigationMock } from "@/src/test/navigationMock";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import BudgetsList from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  listBudgets: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactions: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const mockedListBudgets = listBudgets as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;

const SPACE_ID = "space-1";
const NOW = new Date("2026-08-15T12:00:00.000Z");

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const space: Space = {
  id: SPACE_ID,
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const category: SpaceCategory = {
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const makeBudget = (overrides: Partial<Budget> = {}): Budget => ({
  id: "2026-08_total",
  periodKey: "2026-08",
  scope: "total",
  limitMinor: 100_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (
  overrides: Partial<FinanceTransaction> = {}
): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 20_000,
  currency: "COP",
  occurredAt: new Date("2026-08-10T12:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-10"),
  updatedAt: new Date("2026-08-10"),
  schemaVersion: 2,
  ...overrides,
});

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  mockedListBudgets.mockReset().mockResolvedValue([]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: SPACE_ID, role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(space);
  mockNavigation.navigate.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

const renderScreen = async (canCreate = true, initialMonth?: { spaceId: string; periodKey: string }) => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <ThemeProvider>{withQueryClient(<BudgetsList canCreate={canCreate} initialMonth={initialMonth} />, queryClient)}</ThemeProvider>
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
    await Promise.resolve();
  });
};

describe("BudgetsList", () => {
  it("muestra skeleton durante la carga inicial", async () => {
    mockedListBudgets.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it.each([
    [SPACE_ID, "2026-06", "2026-06"],
    [SPACE_ID, "2025-01", "2026-08"],
    ["other", "2026-07", "2026-08"],
  ])("aplica el mes local solo si pertenece al espacio y al selector: %s %s", async (spaceId, periodKey, expected) => {
    const tree = await renderScreen(false, { spaceId, periodKey });
    await settle();
    const selector = () => tree.root.findByType(SelectField);
    expect(selector().props.value).toBe(expected);
    act(() => selector().props.onChange("2026-09"));
    act(() => seedStore({ periodKey: "2026-07" }));
    expect(selector().props.value).toBe("2026-09");
    act(() => tree.unmount());
  });

  it("muestra error y permite reintentar", async () => {
    mockedListBudgets.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce([]);
    const tree = await renderScreen();
    await settle();

    const error = tree.root.findByType(ErrorState);
    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0);
    await act(async () => {
      await error.props.onRetry();
    });
    expect(mockedListBudgets).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it("desde el mes explorado de Reportes el alta recibe la selección local sin cambiar Inicio", async () => {
    act(() => seedStore({ periodKey: "2026-08" }));
    const tree = await renderScreen(true, { spaceId: SPACE_ID, periodKey: "2026-07" });
    await settle();

    expect(tree.root.findByType(PlanEmptyState).props.title).toBe("Ponle un límite a tus gastos");
    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    expect(tree.root.findAllByType(AppButton).map(({ props }) => props.title)).toEqual(["Crear presupuesto"]);
    act(() => tree.root.findByType(AppButton).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBudget", { initialMonth: { spaceId: SPACE_ID, periodKey: "2026-07" } });
    expect(useStore.getState().periodKey).toBe("2026-08");
    act(() => tree.unmount());
  });

  it("si solo falta el del mes elegido, no vuelve a explicar los presupuestos y crear queda abajo", async () => {
    mockedListBudgets.mockResolvedValue([makeBudget()]);
    const tree = await renderScreen(true, { spaceId: SPACE_ID, periodKey: "2026-07" });
    await settle();

    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0);
    expect(tree.root.findByType(EmptyState).props.title).toBe("Aún no tienes presupuestos para este mes.");
    expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
    const button = tree.root.findByType(PlanAddButton);
    expect(tree.root.findByType(ScrollView).findAllByType(PlanAddButton)).toHaveLength(0);
    act(() => button.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBudget", { initialMonth: { spaceId: SPACE_ID, periodKey: "2026-07" } });
    act(() => tree.unmount());
  });

  it("sin presupuestos, quien solo mira no ve una invitación a crear", async () => {
    const tree = await renderScreen(false);
    await settle();
    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(0);
    expect(tree.root.findByType(EmptyState).props.description).toBeUndefined();
    expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("muestra el selector con el mes actual aun en el estado vacío", async () => {
    const tree = await renderScreen();
    await settle();

    const select = tree.root.findByType(SelectField);
    expect(select.props.testID).toBe("budgets-period-select");
    expect(select.props.value).toBe("2026-08");
    expect(select.props.options[2]).toEqual({
      label: "Agosto de 2026",
      value: "2026-08",
    });
    expect(tree.root.findByType(PlanEmptyState)).toBeTruthy();
    act(() => tree.unmount());
  });

  it("usa el mes vigente en la zona del espacio, aunque Inicio tenga otro mes", async () => {
    jest.setSystemTime(new Date("2026-08-01T02:00:00Z"));
    act(() => seedStore({ periodKey: "2026-08" }));
    mockedListBudgets.mockResolvedValue([
      makeBudget(),
      makeBudget({
        id: "2026-07_category_cat-1",
        periodKey: "2026-07",
        scope: "category",
        categoryId: "cat-1",
      }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(SelectField).props.value).toBe("2026-07");
    expect(tree.root.findAllByType(BudgetCard).map((card) => card.props.title)).toEqual([
      "Mercado",
    ]);
    act(() => tree.unmount());
  });

  it("muestra total y categoría con el progreso calculado y omite otros periodos", async () => {
    const total = makeBudget();
    const categoryBudget = makeBudget({
      id: "2026-08_category_cat-1",
      scope: "category",
      categoryId: "cat-1",
      limitMinor: 50_000,
    });
    mockedListBudgets.mockResolvedValue([
      total,
      categoryBudget,
      makeBudget({ id: "2026-07_total", periodKey: "2026-07" }),
    ]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction(),
      makeTransaction({ id: "tx-2", categoryId: "cat-2", amountMinor: 10_000 }),
    ]);
    const tree = await renderScreen();
    await settle();

    const cards = tree.root.findAllByType(BudgetCard);
    expect(cards.map((card) => card.props.title)).toEqual(["Todos los gastos", "Mercado"]);
    expect(cards[0].props.progress.spentMinor).toBe(30_000);
    expect(cards[0].props.progress.remainingMinor).toBe(70_000);
    expect(cards[1].props.progress.spentMinor).toBe(20_000);
    expect(cards[1].props.progress.remainingMinor).toBe(30_000);
    act(() => tree.unmount());
  });

  it.each([
    { scope: "total", categoryId: undefined },
    { scope: "category", categoryId: "cat-1" },
  ] as const)("abre los gastos de $scope en el mes elegido en el selector", async ({ scope, categoryId }) => {
    act(() => seedStore({ periodKey: "2026-08" }));
    mockedListBudgets.mockResolvedValue([
      makeBudget(),
      makeBudget({ id: `2026-07_${scope}`, periodKey: "2026-07", scope, categoryId }),
    ]);
    const tree = await renderScreen();
    await settle();

    act(() => tree.root.findByType(SelectField).props.onChange("2026-07"));
    act(() => tree.root.findByType(BudgetCard).props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      categoryId,
      budgetMonth: { periodKey: "2026-07", timezone: "America/Bogota" },
      type: "expense",
      status: "posted",
    });
    expect(tree.root.findByType(SelectField).props.value).toBe("2026-07");
    expect(useStore.getState().periodKey).toBe("2026-08");
    act(() => tree.unmount());
  });

  it("abre edición con el presupuesto serializado", async () => {
    const budget = makeBudget();
    mockedListBudgets.mockResolvedValue([budget]);
    const tree = await renderScreen();
    await settle();

    act(() => tree.root.findByType(BudgetCard).props.onEditPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBudget", {
      budget: serializeBudget(budget),
    });
    act(() => tree.unmount());
  });

  it("permite consultar movimientos del presupuesto sin ofrecer altas ni edición al viewer", async () => {
    mockedListBudgets.mockResolvedValue([makeBudget()]);
    const tree = await renderScreen(false);
    await settle();

    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    const card = tree.root.findByType(BudgetCard);
    expect(card.props.onEditPress).toBeUndefined();
    act(() => card.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      categoryId: undefined,
      budgetMonth: { periodKey: "2026-08", timezone: "America/Bogota" },
      type: "expense",
      status: "posted",
    });
    act(() => tree.unmount());
  });

  it.each([
    ["los presupuestos", mockedListBudgets],
    ["los movimientos", mockedListTransactions],
  ])("sin red y sin %s dice que falta conexión y deja reintentar", async (_label, source) => {
    mockedListBudgets.mockResolvedValue([makeBudget()]);
    source.mockRejectedValueOnce(new FirebaseError("unavailable", "Sin conexión"));
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findByType(ErrorState).props.message).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
    expect(tree.root.findAllByType(BudgetCard)).toHaveLength(0);

    await act(async () => { await tree.root.findByType(ErrorState).props.onRetry(); });
    await settle();
    expect(tree.root.findAllByType(BudgetCard)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it.each([true, false])("muestra el banner offline y conserva el selector (con caché: %s)", async (hasCache) => {
    mockedListBudgets.mockResolvedValue(hasCache ? [makeBudget()] : []);
    const tree = await renderScreen();
    await settle();

    mockedListBudgets.mockRejectedValue(new FirebaseError("unavailable", "Sin conexión"));
    await act(async () => { await queryClient.invalidateQueries(); });
    await settle();

    expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
    expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
    expect(tree.root.findByType(SelectField).props.value).toBe("2026-08");
    expect(tree.root.findAllByType(BudgetCard)).toHaveLength(hasCache ? 1 : 0);
    expect(tree.root.findAllByType(PlanEmptyState)).toHaveLength(hasCache ? 0 : 1);
    act(() => tree.unmount());
  });
});
