import React from "react";
import renderer, { act } from "react-test-renderer";
import { RefreshControl, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import BudgetCard from "@/src/components/BudgetCard";
import DonutChartHome from "@/src/components/DonutChartHome";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { MetricCard } from "@/src/components/MetricCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import ReportTrendChart from "@/src/components/ReportTrendChart";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { listBudgets } from "@/src/data/firebase/repositories/budgetsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import {
  getSpace,
  listUserSpaceRefs,
} from "@/src/data/firebase/repositories/spacesRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { Budget } from "@/src/models/Budget";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { createNavigationMock } from "@/src/test/navigationMock";
import {
  createTestQueryClient,
  withQueryClient,
} from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import ReportsV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactions: jest.fn(),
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
jest.mock("react-native-gifted-charts", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require("react-native");
  return {
    LineChart: (props: object) => createElement(View, { ...props, testID: "line-chart" }),
    PieChart: (props: object) => createElement(View, { ...props, testID: "pie-chart" }),
  };
});

const mockedListTransactions = listTransactions as jest.Mock;
const mockedListBudgets = listBudgets as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const SPACE_ID = "space-1";
const NOW = new Date("2026-08-15T15:00:00.000Z");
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

const makeTransaction = (
  overrides: Partial<FinanceTransaction> = {}
): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 20_000,
  currency: "COP",
  occurredAt: new Date("2026-08-10T15:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
  costNature: "fixed",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-10"),
  updatedAt: new Date("2026-08-10"),
  schemaVersion: 2,
  ...overrides,
});
const makeBudget = (overrides: Partial<Budget> = {}): Budget => ({
  id: "budget-1",
  periodKey: "2026-08",
  scope: "category",
  categoryId: "cat-1",
  limitMinor: 750_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(NOW);
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedListBudgets.mockReset().mockResolvedValue([]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListUserSpaceRefs
    .mockReset()
    .mockResolvedValue([{ spaceId: SPACE_ID, role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(space);
  mockNavigation.navigate.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<ReportsV2 />, queryClient)}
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

describe("ReportsV2", () => {
  it("muestra skeleton durante la carga inicial", async () => {
    mockedListTransactions.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();
    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("muestra error y permite reintentar", async () => {
    mockedListTransactions
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce([]);
    const tree = await renderScreen();
    await settle();

    const error = tree.root.findByType(ErrorState);
    await act(async () => {
      await error.props.onRetry();
    });
    expect(mockedListTransactions).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it("sin caché y offline muestra un estado honesto", async () => {
    mockedListTransactions.mockRejectedValueOnce(
      new FirebaseError("unavailable", "The service is currently unavailable.")
    );
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
    expect(tree.root.findByType(EmptyState).props.title).toBe(
      "Sin datos guardados en este dispositivo."
    );
    act(() => tree.unmount());
  });

  it("usa el período compartido y el Budget real en el reporte", async () => {
    act(() => seedStore({ periodKey: "2026-07" }));
    mockedListTransactions.mockResolvedValue([
      makeTransaction({
        occurredAt: new Date("2026-07-10T15:00:00.000Z"),
        amountMinor: 25_000,
      }),
    ]);
    mockedListBudgets.mockResolvedValue([
      makeBudget({ periodKey: "2026-07", limitMinor: 900_000 }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(SelectField).props.value).toBe("2026-07");
    expect(tree.root.findByType(BudgetCard).props.limitMinor).toBe(900_000);
    expect(tree.root.findByType(ReportTrendChart).props.data.at(-1).periodKey).toBe(
      "2026-07"
    );
    const lineChart = tree.root.findByProps({ testID: "line-chart" });
    expect(lineChart.props.data).toHaveLength(6);
    expect(lineChart.props.data2).toHaveLength(6);
    expect(lineChart.props.data3).toHaveLength(6);
    act(() => tree.unmount());
  });

  it("navega desde categoría y naturaleza de costo con filtros exactos", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();

    const categoryRow = tree.root.find(
      (node) =>
        node.props.accessibilityHint === "Ver movimientos de esta categoría"
    );
    act(() => categoryRow.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      categoryId: "cat-1",
      period: "thisMonth",
      type: "expense",
      status: "posted",
    });

    const fixedCard = tree.root
      .findAllByType(MetricCard)
      .find((node) => node.props.label === "Fijo")!;
    act(() => fixedCard.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("TransactionsListV2", {
      costNature: "fixed",
      period: "thisMonth",
      type: "expense",
      status: "posted",
    });
    act(() => tree.unmount());
  });

  it("sin datos conserva ceros honestos y estados vacíos por bloque", async () => {
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(DonutChartHome).props.data).toEqual([
      expect.objectContaining({ type: "nodata", mount: 0 }),
    ]);
    expect(tree.root.findByType(ReportTrendChart).props.data).toHaveLength(6);
    const budgetEmpty = tree.root
      .findAllByType(Text)
      .find((node) => node.props.children === "Aún no hay presupuestos para este período.");
    expect(budgetEmpty).toBeTruthy();
    act(() => tree.unmount());
  });

  it("pull-to-refresh vuelve a pedir las tres fuentes", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();

    const callsBefore = mockedListTransactions.mock.calls.length;
    await act(async () => {
      await tree.root.findByType(RefreshControl).props.onRefresh();
    });
    expect(mockedListTransactions.mock.calls.length).toBeGreaterThan(callsBefore);
    expect(mockedListBudgets.mock.calls.length).toBeGreaterThan(1);
    expect(mockedListSpaceCategories.mock.calls.length).toBeGreaterThan(1);
    act(() => tree.unmount());
  });
});
