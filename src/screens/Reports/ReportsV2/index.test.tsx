import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
import React from "react";
import renderer, { act } from "react-test-renderer";
import { RefreshControl, StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import OfflineBanner from "@/src/components/OfflineBanner";
import ReportTrendChart from "@/src/components/ReportTrendChart";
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
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { createNavigationMock } from "@/src/test/navigationMock";
import {
  createTestQueryClient,
  withQueryClient,
} from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import ReportsV2 from "./index";
import { BudgetCheck } from "./ReportBreakdown";
import { FlowHero } from "./FlowHero";
import { MonthStepper } from "./MonthStepper";
import { formatMoney } from "@/src/domain/money";
import { useStore } from "@/src/store";
import * as summaries from "@/src/features/reports/buildReportSummary";

const mockNavigation = createNavigationMock();
let mockUser = { uid: "u1" };
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: mockUser }),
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
  mockUser = { uid: "u1" };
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
        <ThemeProvider>{withQueryClient(<ReportsV2 />, queryClient)}</ThemeProvider>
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

const screenCopy = (tree: renderer.ReactTestRenderer) => tree.root.findAll(() => true)
  .flatMap(({ props }) => [props.children, props.accessibilityLabel, props.accessibilityHint].flat())
  .filter((value) => typeof value === "string").join("\n");

describe("ReportsV2", () => {
  it.each([
    [mockedListTransactions, "permission-denied"],
    [mockedListBudgets, "unauthenticated"],
    [mockedListSpaceCategories, "permission-denied"],
    [mockedListUserSpaceRefs, "unauthenticated"],
  ] as const)("protege incluso la caché frente a una denegación (fuente %#)", async (source, code) => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    mockedListBudgets.mockResolvedValue([makeBudget()]);
    mockedListSpaceCategories.mockResolvedValue([{ ...category, name: "CATEGORIA-CENTINELA" }]);
    let tree = await renderScreen();
    expect(screenCopy(tree)).toContain("CATEGORIA-CENTINELA");
    const offline = new FirebaseError("unavailable", "sin red");
    source.mockRejectedValueOnce(new FirebaseError(code, "NO-EXPONER"));
    await act(async () => { await queryClient.refetchQueries(); });
    const protectedScreen = () => {
      expect(tree.root.findByType(ErrorState).props.message).toBe("No pudimos confirmar tu acceso a este reporte.");
      expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(0);
      expect(tree.root.findAllByType(FlowHero)).toHaveLength(0);
      expect(tree.root.findAllByType(MonthStepper)).toHaveLength(0);
      expect(tree.root.findAllByType(BudgetCheck)).toHaveLength(0);
      expect(screenCopy(tree)).not.toMatch(/CATEGORIA-CENTINELA|NO-EXPONER|Espacio activo:|Ver movimientos/);
    };
    protectedScreen();
    await act(async () => { await queryClient.refetchQueries(); });
    protectedScreen();
    act(() => tree.unmount());
    tree = await renderScreen();
    protectedScreen();

    const ordinaryRead = source.getMockImplementation()!;
    source.mockImplementation((...args: unknown[]) =>
      args.includes("server") ? Promise.reject(offline) : ordinaryRead(...args)
    );
    await act(async () => { await tree.root.findByType(ErrorState).props.onRetry(); });
    protectedScreen();

    source.mockImplementation(ordinaryRead);
    mockedListTransactions.mockImplementation(async (_id, _limit, readSource) =>
      [makeTransaction({ amountMinor: readSource === "server" ? 42_000 : 20_000 })]
    );
    await act(async () => { await tree.root.findByType(ErrorState).props.onRetry(); });
    expect(screenCopy(tree)).toContain("CATEGORIA-CENTINELA");
    expect(tree.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(42_000);
    act(() => tree.unmount());
  });

  it("no traslada el bloqueo entre espacios ni usa una reconfirmación terminada tras el cambio", async () => {
    mockedListUserSpaceRefs.mockResolvedValue([SPACE_ID, "B"].map((spaceId) => ({ spaceId, role: "owner" })));
    mockedGetSpace.mockImplementation(async (id) => ({ ...space, id, name: id }));
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    mockedListTransactions.mockRejectedValueOnce(new FirebaseError("permission-denied", "revocado"));
    await act(async () => { await queryClient.refetchQueries(); });

    let resolveServer!: (rows: FinanceTransaction[]) => void;
    mockedListTransactions.mockImplementation(async (_id, _limit, source) => source === "server"
      ? new Promise<FinanceTransaction[]>((resolve) => { resolveServer = resolve; })
      : [makeTransaction()]);
    let retry!: Promise<void>;
    act(() => { retry = tree.root.findByType(ErrorState).props.onRetry(); });
    await settle();
    await act(async () => { seedStore({ activeSpaceId: "B" }); });
    expect(tree.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(20_000);
    await act(async () => {
      resolveServer([makeTransaction({ amountMinor: 42_000 })]);
      await retry;
    });
    expect(tree.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(20_000);
    await act(async () => { seedStore({ activeSpaceId: SPACE_ID }); });
    expect(tree.root.findAllByType(FlowHero)).toHaveLength(0);
    expect(tree.root.findByType(ErrorState).props.message).toContain("confirmar tu acceso");
    act(() => tree.unmount());
  });

  it("reabre desde el servidor aunque el último refetch ordinario haya sido denegado", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    mockedListTransactions.mockRejectedValueOnce(new FirebaseError("permission-denied", "revocado"));
    await act(async () => { await queryClient.refetchQueries(); });
    expect(tree.root.findAllByType(FlowHero)).toHaveLength(0);

    mockedGetSpace.mockImplementation(async (_id, source) => {
      if (source !== "server") throw new FirebaseError("unavailable", "sin lectura autorizada");
      return space;
    });
    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 42_000 })]);
    await act(async () => { await tree.root.findByType(ErrorState).props.onRetry(); });
    expect(tree.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(42_000);
    act(() => tree.unmount());
  });

  it("una sesión nueva del mismo usuario no hereda el bloqueo de la anterior", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const previous = await renderScreen();
    mockedListTransactions.mockRejectedValueOnce(new FirebaseError("unauthenticated", "sesion anterior"));
    await act(async () => { await queryClient.refetchQueries(); });
    expect(previous.root.findAllByType(FlowHero)).toHaveLength(0);
    act(() => previous.unmount());

    mockUser = { uid: "u1" };
    queryClient.clear();
    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 42_000 })]);
    const current = await renderScreen();
    expect(current.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(42_000);
    act(() => current.unmount());
  });

  it.each([false, true])("unavailable conserva datos confirmados del espacio, incluso [] (vacío: %s)", async (empty) => {
    mockedListTransactions.mockResolvedValue(empty ? [] : [makeTransaction()]);
    const tree = await renderScreen();
    mockedListTransactions.mockRejectedValue(new FirebaseError("unavailable", "sin red"));
    await act(async () => { await tree.root.findByType(RefreshControl).props.onRefresh(); });
    expect(tree.root.findByType(OfflineBanner)).toBeTruthy();
    if (empty) expect(screenCopy(tree)).toContain("Sin ingresos ni gastos en estos seis meses");
    else expect(tree.root.findByType(FlowHero).props.flow.current.expenseMinor).toBe(20_000);
    expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("al pasar de A a B no reutiliza el reporte de A ni interpreta categorías pendientes como vacías", async () => {
    mockedListUserSpaceRefs.mockResolvedValue([SPACE_ID, "B"].map((spaceId) => ({ spaceId, role: "owner" })));
    mockedGetSpace.mockImplementation(async (id) => ({ ...space, id, name: id }));
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    let answer!: (rows: SpaceCategory[]) => void;
    mockedListSpaceCategories.mockImplementation((id) => id === SPACE_ID
      ? Promise.resolve([{ ...category, name: "SOLO-EN-A" }])
      : new Promise<SpaceCategory[]>((resolve) => { answer = resolve; }));
    const tree = await renderScreen();
    expect(screenCopy(tree)).toContain("SOLO-EN-A");
    await act(async () => { seedStore({ activeSpaceId: "B" }); });
    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    expect(tree.root.findAllByType(FlowHero)).toHaveLength(0);
    expect(screenCopy(tree)).not.toMatch(/SOLO-EN-A|Sin categoría|Sin presupuestos/);
    await act(async () => { answer([{ ...category, name: "SOLO-EN-B" }]); });
    expect(screenCopy(tree)).toContain("SOLO-EN-B");
    expect(screenCopy(tree)).not.toContain("SOLO-EN-A");
    act(() => tree.unmount());
  });

  it("no convierte un presupuesto sin primera respuesta por error en un presupuesto inexistente", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    mockedListBudgets.mockRejectedValue(new Error("NO-EXPONER"));
    const tree = await renderScreen();
    expect(tree.root.findByType(ErrorState)).toBeTruthy();
    expect(tree.root.findAllByType(BudgetCheck)).toHaveLength(0);
    expect(screenCopy(tree)).not.toMatch(/Sin presupuestos|NO-EXPONER/);
    act(() => tree.unmount());
  });

  it("al volver a pintar no recalcula el reporte; al cambiar de día civil sí", async () => {
    const build = jest.spyOn(summaries, "buildReportSummary");
    try {
      mockedListTransactions.mockResolvedValue([makeTransaction()]);
      const tree = await renderScreen();
      build.mockClear();
      act(() => useHiddenAmounts.setState({ hidden: true }));
      act(() => seedStore({ periodKey: "2026-08" }));
      expect(build).not.toHaveBeenCalled();
      jest.setSystemTime(new Date("2026-08-16T05:01:00Z"));
      act(() => seedStore({ periodKey: null }));
      expect(build).toHaveBeenCalledTimes(2);
      act(() => tree.unmount());
    } finally { build.mockRestore(); act(() => useHiddenAmounts.setState({ hidden: false })); }
  });

  it("actualiza el mes civil con la zona del espacio aunque el periodo compartido sea implícito", async () => {
    jest.setSystemTime(new Date("2026-09-01T04:59:00Z"));
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    const month = () => tree.root.findByType(ReportTrendChart).props.selectedKey;
    expect(month()).toBe("2026-08"); // Bogotá todavía está en agosto.
    mockedGetSpace.mockResolvedValue({ ...space, timezone: "UTC" });
    await act(async () => { await queryClient.refetchQueries(); });
    expect(month()).toBe("2026-09");
    mockedGetSpace.mockResolvedValue(space);
    await act(async () => { await queryClient.refetchQueries(); });
    expect(month()).toBe("2026-08");
    jest.setSystemTime(new Date("2026-09-01T05:00:00Z"));
    await act(async () => { await queryClient.refetchQueries(); });
    expect(month()).toBe("2026-09");
    act(() => tree.unmount());
  });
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
      "No hay un reporte completo guardado para este espacio."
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

    expect(tree.root.findByType(MonthStepper).props.periodKey).toBe("2026-07");
    expect(tree.root.findByType(BudgetCheck).props.entries[0].budget.limitMinor).toBe(900_000);
    const chart = tree.root.findByType(ReportTrendChart);
    expect(chart.props.data).toHaveLength(6);
    expect(chart.props.selectedKey).toBe("2026-07");
    expect(chart.props.data.at(-1).periodKey).toBe("2026-08");
    act(() => tree.unmount());
  });

  it("navega desde categoría y naturaleza de costo con filtros exactos", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction(), makeTransaction({ id: "tx-variable", categoryId: undefined, costNature: "variable" })]);
    const tree = await renderScreen();
    await settle();

    const categoryRow = tree.root.find(
      (node) =>
        node.props.accessibilityHint === "Ver movimientos de esta categoría" && typeof node.props.onPress === "function"
    );
    act(() => categoryRow.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      categoryId: "cat-1",
      period: "thisMonth",
      reportMonth: { periodKey: "2026-08", timezone: space.timezone },
      type: "expense",
      status: "posted",
    });

    const fixedCard = tree.root.find(
      (node) => node.props.accessibilityHint === "Ver movimientos: gastos que se repiten" && typeof node.props.onPress === "function"
    );
    act(() => fixedCard.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith("TransactionsListV2", {
      costNature: "fixed",
      period: "thisMonth",
      reportMonth: { periodKey: "2026-08", timezone: space.timezone },
      type: "expense",
      status: "posted",
    });
    act(() => tree.unmount());
  });

  it("sin datos reemplaza la gráfica en vez de dibujar valores ficticios", async () => {
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ReportTrendChart)).toHaveLength(0);
    const budgetEmpty = tree.root
      .findAllByType(Text)
      .find((node) => node.props.children === "Sin presupuestos en agosto.");
    expect(budgetEmpty).toBeTruthy();
    act(() => tree.unmount());
  });

  it("al tocar otro mes actualiza el desglose sin desplazar la gráfica y respeta el límite del detalle histórico", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction(),
      makeTransaction({ id: "tx-june", occurredAt: new Date("2026-06-05T15:00:00.000Z"), amountMinor: 50_000 }),
    ]);
    mockedListBudgets.mockResolvedValue([makeBudget({ periodKey: "2026-06" })]);
    const tree = await renderScreen();
    await settle();

    const chart = () => tree.root.findByType(ReportTrendChart);
    const june = tree.root.find((node) =>
      node.props.accessibilityLabel?.startsWith("Jun") && typeof node.props.onPress === "function"
    );
    act(() => june.props.onPress());
    expect(chart().props.selectedKey).toBe("2026-06");
    expect(chart().props.data.at(-1).periodKey).toBe("2026-08");
    expect(tree.root.findByType(MonthStepper).props.periodKey).toBe("2026-06");
    expect(useStore.getState().periodKey).toBe("2026-06");
    expect(tree.root.findByType(BudgetCheck).props.entries[0].progress.spentMinor).toBe(50_000);
    expect(tree.root.findByType(BudgetCheck).props.onDrillDown).toBeUndefined();
    const sharedPeriod = useStore.getState().periodKey;
    act(() => tree.root.findByType(BudgetCheck).props.onPlan());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("Home", { screen: "Plan", params: { section: "budgets", budgetPreview: { spaceId: SPACE_ID, periodKey: "2026-06" } } });
    expect(useStore.getState().periodKey).toBe(sharedPeriod);

    act(() => tree.unmount());
  });

  it("las flechas recorren todo el historial, la gráfica solo se mueve si hace falta y no se pasa del mes actual", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction(),
      makeTransaction({ id: "old", occurredAt: new Date("2026-02-05T15:00:00Z") }),
    ]);
    const tree = await renderScreen();
    await settle();
    const stepper = () => tree.root.findByType(MonthStepper).props;
    const months = () => tree.root.findByType(ReportTrendChart).props.data.map((point: { periodKey: string }) => point.periodKey);
    const initial = months();
    expect(stepper().onNext).toBeUndefined();
    for (let step = 0; step < 5; step += 1) act(() => stepper().onPrevious());
    expect(stepper().periodKey).toBe("2026-03");
    expect(months()).toEqual(initial);
    act(() => stepper().onPrevious());
    expect(stepper().periodKey).toBe("2026-02");
    expect(months()[0]).toBe("2026-02");
    expect(stepper().onPrevious).toBeUndefined();
    act(() => stepper().onNext());
    for (let step = 0; step < 5; step += 1) act(() => stepper().onNext());
    expect(stepper().periodKey).toBe("2026-08");
    expect(useStore.getState().periodKey).toBeNull();
    act(() => tree.unmount());
  });

  it("si Inicio tenía elegido un mes futuro, el reporte abre en el actual", async () => {
    act(() => seedStore({ periodKey: "2026-11" }));
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findByType(MonthStepper).props.periodKey).toBe("2026-08");
    act(() => tree.unmount());
  });

  it("dice cuánto cambió el gasto, en total y por categoría, frente al mes anterior", async () => {
    mockedListSpaceCategories.mockResolvedValue([category, { ...category, id: "cat-2", name: "Transporte" }]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ amountMinor: 50_000 }),
      makeTransaction({ id: "new", categoryId: "cat-2", amountMinor: 10_000 }),
      makeTransaction({ id: "july", amountMinor: 20_000, occurredAt: new Date("2026-07-10T15:00:00Z") }),
      makeTransaction({ id: "income", type: "income", amountMinor: 100_000 }),
    ]);
    const tree = await renderScreen();
    await settle();
    const copy = screenCopy(tree);
    expect(copy).toContain("Gastaste en agosto");
    expect(copy).toContain(`${formatMoney(40_000, "COP")} más que en julio`);
    expect(copy).toContain(`${formatMoney(30_000, "COP")} más que en jul.`);
    expect(copy).toContain("Sin gastos en jul.");
    expect(copy).toContain("Te quedó el 40 % de lo que ingresó");
    expect(copy).toContain("Todo se repite");
    act(() => tree.unmount());
  });

  it("al pasarse del presupuesto la barra corta donde estaba el límite", async () => {
    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 100_000 })]);
    mockedListBudgets.mockResolvedValue([makeBudget({ limitMinor: 75_000 })]);
    const tree = await renderScreen();
    await settle();
    const copy = screenCopy(tree);
    expect(copy).toContain(`Te pasaste por ${formatMoney(25_000, "COP")}`);
    expect(copy).toContain(`Límite: ${formatMoney(75_000, "COP")}`);
    expect(StyleSheet.flatten(tree.root.findAllByProps({ testID: "budget-limit-budget-1" })[0].props.style).width).toBe("75%");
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

  it.each(["COP", "USD", "EUR"])("hero, escala y lectura exacta en %s", async (currency) => {
    mockedGetSpace.mockResolvedValue({ ...space, baseCurrency: currency });
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ currency, amountMinor: 24002 }),
      makeTransaction({ currency, id: "income", type: "income", amountMinor: 12001 }),
    ]);
    const tree = await renderScreen();
    await settle();
    const heroText = () => tree.root.findByType(FlowHero).findAllByType(Text).map((n) => n.props.children);
    expect(heroText()).toEqual(expect.arrayContaining([-12001, 24002, 12001].map((v) => formatMoney(v, currency))));
    const chart = tree.root.findByType(ReportTrendChart);
    const bar = (key: string) => StyleSheet.flatten(chart.findAllByProps({ testID: `bar-2026-08-${key}` })[0].props.style);
    expect(bar("expense").height).toBe(2 * bar("income").height);
    expect(StyleSheet.flatten(chart.findAllByProps({ testID: "bar-2026-07-income" })[0].props.style).height).toBe(0);
    expect(chart.findAllByProps({ accessibilityLabel: `Agosto de 2026, Ingresos: ${formatMoney(12001, currency)}, Gastos: ${formatMoney(24002, currency)}` }).length).toBeGreaterThan(0);
    act(() => chart.props.onMonthPress(chart.props.data.at(-2)));
    expect(heroText()).toContain(formatMoney(0, currency));
    act(() => tree.unmount());
  });

  it("no ofrece registrar al viewer sin actividad", async () => {
    mockedListUserSpaceRefs.mockResolvedValue([{ spaceId: SPACE_ID, role: "viewer" }]);
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findAllByType(Text).map((n) => n.props.children)).not.toContain("Registrar movimiento");
    expect(tree.root.findByType(BudgetCheck)).toBeTruthy();
    act(() => tree.unmount());
  });
});

/** Every text and accessibility label, visible or not. */
const allCopy = (tree: ReturnType<typeof renderer.create>) => tree.root
  .findAll((node) => typeof node.type === "string")
  .flatMap(({ props }) => [props.accessibilityLabel, ...React.Children.toArray(props.children)])
  .filter((part) => typeof part === "string" || typeof part === "number")
  .join(" ");

it("con los montos ocultos no queda ninguno, tampoco en la escala ni en las etiquetas de la gráfica", async () => {
  mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 42_000 })]);
  const tree = await renderScreen();
  await settle();
  expect(allCopy(tree)).toContain("42.000");
  act(() => useHiddenAmounts.setState({ hidden: true }));
  const screen = allCopy(tree);
  expect(screen).not.toMatch(/42\.000|42 mil|\$\s\d/);
  expect(screen).toContain("monto oculto");
  expect(screen).toContain("100 %");
  act(() => tree.unmount());
});
