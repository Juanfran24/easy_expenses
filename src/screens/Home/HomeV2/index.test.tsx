import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
// S-09.2+U-09.1: pantalla nueva sobre `buildDashboard` (S-09.1). A
// diferencia de la v1 (donut + Transaction legado, sin pruebas por el
// bloqueo de gifted-charts documentado en U-00.1), esta v2 no importa
// ningún gráfico, así que sí tiene cobertura completa. Mismo patrón de
// mocking que BudgetsList/BillsListV2 (S-08.3/S-06.5): se mockean los
// repositorios, no los hooks, para ejercitar la composición real de
// React Query + buildDashboard.
import React from "react";
import renderer, { act } from "react-test-renderer";
import { AppState, AppStateStatus, RefreshControl, Text } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { AppButton } from "@/src/components/AppButton";
import { AttentionCard } from "@/src/components/AttentionCard";
import BillCard from "@/src/components/BillCard";
import BudgetCard from "@/src/components/BudgetCard";
import { GoalSnapshot } from "./GoalSnapshot";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { SpaceHeader } from "@/src/features/spaces/ui/SpaceHeader";
import OfflineBanner from "@/src/components/OfflineBanner";
import { SelectField } from "@/src/components/SelectField";
import Skeleton from "@/src/components/Skeleton";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { ArchivedBillReferenceError, payBillOccurrence } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { listBillOccurrences } from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { listBills } from "@/src/data/firebase/repositories/billsRepository";
import { listBudgets } from "@/src/data/firebase/repositories/budgetsRepository";
import { listGoalContributions } from "@/src/data/firebase/repositories/goalContributionsRepository";
import { listGoals } from "@/src/data/firebase/repositories/goalsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { formatMoney } from "@/src/domain/money";
import * as dashboardModule from "@/src/features/home/buildDashboard";
import * as insightsModule from "@/src/features/home/buildInsights";
import { Account } from "@/src/models/Account";
import { Bill, serializeBill } from "@/src/models/Bill";
import { BillOccurrence, serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { Budget } from "@/src/models/Budget";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { GoalContribution } from "@/src/models/GoalContribution";
import { SavingsGoal, serializeSavingsGoal } from "@/src/models/SavingsGoal";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { createNavigationMock } from "@/src/test/navigationMock";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import HomeV2 from "./index";
import { FlowOverview } from "./FlowOverview";
import { BalanceScene } from "./BalanceScene";
import { Welcome } from "./Welcome";

const mockNavigation = createNavigationMock();
const mockNotify = jest.fn();
jest.mock("@/src/components/SuccessNotice", () => ({ useSuccessNotice: () => mockNotify }));
jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: { View: jest.requireActual("react-native").View },
  FadeInDown: { duration: () => ({ reduceMotion: () => undefined }) },
  ReduceMotion: { System: "system" },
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
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactions: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/budgetsRepository", () => ({
  listBudgets: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/goalsRepository", () => ({
  listGoals: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/goalContributionsRepository", () => ({
  listGoalContributions: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billsRepository", () => ({
  listBills: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  listBillOccurrences: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  payBillOccurrence: jest.fn(),
  ArchivedBillReferenceError: class extends Error {},
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
// S-09.4: el FAB (SpeedFabView) ahora se renderiza en HomeV2 y monta
// useDataVersion(), que lee este repositorio — sin mockear, arrastraría
// src/database (Firebase real), mismo motivo ya documentado en
// TransactionsListV2/index.test.tsx.
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn().mockResolvedValue(null),
}));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;
const mockedListBudgets = listBudgets as jest.Mock;
const mockedListGoals = listGoals as jest.Mock;
const mockedListGoalContributions = listGoalContributions as jest.Mock;
const mockedListBills = listBills as jest.Mock;
const mockedListBillOccurrences = listBillOccurrences as jest.Mock;
const mockedPayBillOccurrence = payBillOccurrence as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const SPACE_ID = "space-1";
const TIMEZONE = "America/Bogota";
const NOW = new Date("2026-08-15T15:00:00.000Z"); // 2026-08-15 10:00 en Bogota

const space: Space = {
  id: SPACE_ID,
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: TIMEZONE,
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const account: Account = {
  id: "acc-1",
  name: "Efectivo",
  type: "cash",
  currency: "COP",
  openingBalanceMinor: 500_000,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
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

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 20_000,
  currency: "COP",
  occurredAt: new Date("2026-08-10T15:00:00.000Z"),
  accountId: "acc-1",
  categoryId: "cat-1",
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
  limitMinor: 50_000,
  currency: "COP",
  repeatsMonthly: false,
  createdBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const savingsGoal: SavingsGoal = {
  id: "goal-1", name: "Viaje", targetAmountMinor: 100_000, currency: "COP",
  icon: "flight", color: "#37CAA0", status: "active", createdBy: "u1",
  createdAt: new Date("2026-08-01"), updatedAt: new Date("2026-08-01"), schemaVersion: 2,
};
const goalContribution: GoalContribution = {
  id: "contribution-1", goalId: "goal-1", amountMinor: 60_000, currency: "COP",
  source: "manual", occurredAt: NOW, createdBy: "u1", createdAt: NOW, updatedAt: NOW,
  schemaVersion: 2,
};

const bill: Bill = {
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 100_000,
  currency: "COP",
  categoryId: "cat-1",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: TIMEZONE,
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
};

const makeOccurrence = (overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-10T15:00:00.000Z"), // ya vencida frente a NOW
  amountMinor: 100_000,
  status: "scheduled",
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
  mockedListAccounts.mockReset().mockResolvedValue([]);
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedListBudgets.mockReset().mockResolvedValue([]);
  mockedListGoals.mockReset().mockResolvedValue([]);
  mockedListGoalContributions.mockReset().mockResolvedValue([]);
  mockedListBills.mockReset().mockResolvedValue([]);
  mockedListBillOccurrences.mockReset().mockResolvedValue([]);
  mockedPayBillOccurrence.mockReset().mockResolvedValue({ id: "occ-1" });
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: SPACE_ID, role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(space);
  mockNavigation.navigate.mockReset();
  jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const screen = () => (
  <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
    <ThemeProvider>
      {withQueryClient(<HomeV2 />, queryClient)}
    </ThemeProvider>
  </SafeAreaProvider>
);

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(screen());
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

const findByText = (tree: ReturnType<typeof renderer.create>, text: string) =>
  tree.root.findAllByType(Text).filter((node) => node.props.children === text);

const findByTextIncluding = (tree: ReturnType<typeof renderer.create>, text: string) =>
  tree.root
    .findAllByType(Text)
    .filter((node) => typeof node.props.children === "string" && node.props.children.includes(text));

describe("HomeV2", () => {
  it("muestra skeleton durante la carga inicial", async () => {
    mockedListAccounts.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("muestra error y permite reintentar", async () => {
    mockedListAccounts.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce([]);
    const tree = await renderScreen();
    await settle();

    const error = tree.root.findByType(ErrorState);
    await act(async () => {
      await error.props.onRetry();
    });
    expect(mockedListAccounts).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  describe("bienvenida", () => {
    const automatic: Account = { ...account, id: "unassigned", name: "Sin asignar", openingBalanceMinor: 0 };

    it("con solo la cuenta automática pregunta dónde está la plata y abre la cuenta elegida", async () => {
      mockedListAccounts.mockResolvedValue([automatic]);
      const tree = await renderScreen();
      await settle();

      const welcome = tree.root.findByType(Welcome);
      expect(findByText(tree, "Saldo en cuentas")).toHaveLength(0);
      act(() => welcome.props.onAccount({ name: "Nequi", type: "wallet" }));
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateAccount", { preset: { name: "Nequi", type: "wallet" } });
      act(() => welcome.props.onAccount());
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateAccount", undefined);
      act(() => welcome.props.onExpense());
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateTransactionV2", { type: "expense" });
      act(() => tree.unmount());
    });

    it("la cuenta automática vacía no se suma a las cuentas de la persona", async () => {
      mockedListAccounts.mockResolvedValue([automatic, account]);
      const tree = await renderScreen();
      await settle();
      expect(tree.root.findByType(BalanceScene).props.accountCount).toBe(1);
      act(() => tree.unmount());
    });

    it.each([
      ["hay una cuenta propia", () => mockedListAccounts.mockResolvedValue([automatic, account])],
      ["la cuenta automática tiene movimientos", () => mockedListTransactions.mockResolvedValue([makeTransaction({ accountId: "unassigned" })])],
      ["es un espacio compartido", () => mockedGetSpace.mockResolvedValue({ ...space, type: "household" })],
      ["solo puede mirar", () => mockedListUserSpaceRefs.mockResolvedValue([{ spaceId: SPACE_ID, role: "viewer" }])],
      ["las cuentas siguen cargando", () => mockedListAccounts.mockReturnValue(new Promise(() => {}))],
      ["los movimientos siguen cargando", () => mockedListTransactions.mockReturnValue(new Promise(() => {}))],
      ["las cuentas fallaron", () => mockedListAccounts.mockRejectedValue(new Error("boom"))],
      ["los movimientos fallaron", () => mockedListTransactions.mockRejectedValue(new Error("boom"))],
    ])("no aparece si %s", async (_case, arrange) => {
      mockedListAccounts.mockResolvedValue([automatic]);
      arrange();
      const tree = await renderScreen();
      await settle();
      expect(tree.root.findAllByType(Welcome)).toHaveLength(0);
      act(() => tree.unmount());
    });
  });

  it("un espacio compartido sin cuentas muestra el empty state y navega a crear cuenta", async () => {
    mockedGetSpace.mockResolvedValue({ ...space, type: "household" });
    const tree = await renderScreen();
    await settle();

    const empty = tree.root.findByType(EmptyState);
    expect(empty.props.title).toBe("Aún no tienes cuentas.");
    act(() => empty.props.onAction());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateAccount", undefined);
    act(() => tree.unmount());
  });

  it("muestra el selector con el mes actual cuando el periodo compartido es null", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();

    const select = tree.root.findByType(SelectField);
    expect(select.props.testID).toBe("home-period-select");
    expect(select.props.value).toBe("2026-08");
    expect(select.props.options[2]).toEqual({
      label: "Agosto de 2026",
      value: "2026-08",
    });
    act(() => tree.unmount());
  });

  it("usa el periodo guardado para construir las cifras del dashboard", async () => {
    act(() => seedStore({ periodKey: "2026-07" }));
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction({
        id: "tx-july-income",
        type: "income",
        amountMinor: 65_000,
        categoryId: undefined,
        occurredAt: new Date("2026-07-10T15:00:00.000Z"),
      }),
      makeTransaction({ id: "tx-august", amountMinor: 20_000 }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(SelectField).props.value).toBe("2026-07");
    expect(findByText(tree, formatMoney(65_000, "COP")).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("saldo en cuentas: total del espacio, desglose por cuenta y acceso a Cuentas", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();

    expect(findByText(tree, formatMoney(480_000, "COP")).length).toBeGreaterThan(0); // 500.000 - 20.000
    expect(findByText(tree, "Efectivo").length).toBeGreaterThan(0);

    const verCuentas = tree.root.findAllByProps({ accessibilityLabel: "Ver todas las cuentas y sus saldos" })
      .find((candidate) => typeof candidate.props.onPress === "function")!;
    act(() => verCuentas.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("Accounts", undefined);
    act(() => tree.unmount());
  });

  it("resumen del mes: ingreso, gasto, neto y delta contra el mes anterior", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-expense", type: "expense", amountMinor: 20_000 }),
      makeTransaction({
        id: "tx-income",
        type: "income",
        amountMinor: 100_000,
        categoryId: undefined,
      }),
      // Mes anterior: neto de 10.000 (para poder verificar el delta)
      makeTransaction({
        id: "tx-prev",
        type: "income",
        amountMinor: 10_000,
        occurredAt: new Date("2026-07-05T15:00:00.000Z"),
        categoryId: undefined,
      }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(findByText(tree, formatMoney(100_000, "COP")).length).toBeGreaterThan(0); // ingresos
    expect(findByText(tree, formatMoney(20_000, "COP")).length).toBeGreaterThan(0); // gastos
    expect(findByText(tree, formatMoney(80_000, "COP")).length).toBeGreaterThan(0); // neto (100.000 - 20.000)
    // delta neto: 80.000 (mes actual) - 10.000 (mes anterior) = +70.000
    expect(findByText(tree, `Balance: ${formatMoney(70_000, "COP")} más que el mes anterior`)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("obligaciones: vencidas y próximas con BillCard y accion rapida de marcar pagado", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBills.mockResolvedValue([bill]);
    const overdue = makeOccurrence({ id: "occ-overdue", dueAt: new Date("2026-08-10T15:00:00.000Z") });
    const upcoming = makeOccurrence({ id: "occ-upcoming", dueAt: new Date("2026-08-18T15:00:00.000Z") });
    mockedListBillOccurrences.mockResolvedValue([overdue, upcoming]);
    const tree = await renderScreen();
    await settle();

    const cards = tree.root.findAllByType(BillCard);
    expect(cards.map((card) => card.props.occurrence.id)).toEqual(["occ-overdue", "occ-upcoming"]);

    await act(async () => {
      cards[0].props.onMarkPaid();
    });
    expect(mockedPayBillOccurrence).toHaveBeenCalledWith(
      SPACE_ID,
      "u1",
      expect.objectContaining({ occurrenceId: "occ-overdue" })
    );
    await settle();
    expect(mockNotify).toHaveBeenLastCalledWith("Pago registrado");

    act(() => cards[0].props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", {
      bill: serializeBill(bill),
      occurrence: serializeBillOccurrence(overdue),
    });
    act(() => tree.unmount());
  });

  it("presupuestos en riesgo: excedido con acceso a movimientos filtrados", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBudgets.mockResolvedValue([makeBudget()]);
    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 80_000 })]);
    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(BudgetCard);
    expect(card.props.title).toBe("Mercado");
    expect(card.props.progress.status).toBe("exceeded");

    act(() => card.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      categoryId: "cat-1",
      period: "thisMonth",
      type: "expense",
      status: "posted",
    });
    act(() => tree.unmount());
  });

  it("muestra la meta prioritaria con progreso y navegación", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    mockedListGoals.mockResolvedValue([savingsGoal]);
    mockedListGoalContributions.mockResolvedValue([goalContribution]);
    const tree = await renderScreen(); await settle();
    const card = tree.root.findByType(GoalSnapshot);
    expect(card.props.goal.id).toBe("goal-1");
    expect(card.props.progress).toMatchObject({ contributedMinor: 60_000, remainingMinor: 40_000 });
    act(() => card.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("GoalContributions", { goalId: "goal-1" });
    act(() => card.props.onEdit());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateGoal", { goal: serializeSavingsGoal(savingsGoal) });
    act(() => tree.unmount());
  });

  it("no muestra Meta de ahorro sin metas activas", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    mockedListGoals.mockResolvedValue([{ ...savingsGoal, status: "paused" }]);
    const tree = await renderScreen(); await settle();
    expect(tree.root.findAllByType(GoalSnapshot)).toHaveLength(0);
    expect(findByText(tree, "Tu meta")).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("los pagos próximos y los presupuestos en riesgo se dicen una sola vez", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBudgets.mockResolvedValue([makeBudget({ limitMinor: 310_000 })]);
    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 180_000, categoryId: "cat-1" })]);
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence({ dueAt: new Date("2026-08-18T15:00:00.000Z") })]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(BillCard)).toHaveLength(1);
    expect(tree.root.findAllByType(BudgetCard)).toHaveLength(1);
    expect(tree.root.findAllByType(AttentionCard)).toHaveLength(0);
    expect(findByText(tree, "Para tener en cuenta")).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("la tendencia del gasto del día a día abre sus movimientos", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ amountMinor: 80_000 }),
      makeTransaction({ id: "tx-2", amountMinor: 100_000, occurredAt: new Date("2026-07-10T15:00:00.000Z") }),
    ]);
    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(AttentionCard);
    expect(card.props).toMatchObject({ tone: "neutral", title: "Tu gasto del día a día bajó 20 % frente al mes anterior.", ctaLabel: "Ver movimientos" });
    act(() => card.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("TransactionsListV2", {
      period: "thisMonth", type: "expense", status: "posted", costNature: "variable",
    });
    act(() => tree.unmount());
  });

  it.each([
    [new Error("Ocurrencia no encontrada: occ-1"), "Revisa tu conexión e inténtalo de nuevo."],
    [new ArchivedBillReferenceError("La cuenta Nequi está archivada. Edita el pago y elige otra."), "La cuenta Nequi está archivada. Edita el pago y elige otra."],
    [new UnconfirmedWriteError(Promise.resolve()), expect.stringContaining("no se duplicará"), "Cambio sin confirmar"],
  ])("si no se marcó como pagado dice qué hacer, sin mensajes internos", async (error, message, title = "No se marcó como pagado") => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockRejectedValue(error);
    const tree = await renderScreen();
    await settle();
    await act(async () => { tree.root.findByType(BillCard).props.onMarkPaid(); });
    await settle();
    expect(AppDialog.alert).toHaveBeenCalledWith(title, message);
    act(() => tree.unmount());
  });

  it("pagar dos seguidos no pierde el error del primero", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence({ id: "occ-1" }), makeOccurrence({ id: "occ-2" })]);
    mockedPayBillOccurrence.mockRejectedValueOnce(new Error("sin red"));
    const tree = await renderScreen();
    await settle();
    const [first, second] = tree.root.findAllByType(BillCard);
    await act(async () => { first.props.onMarkPaid(); second.props.onMarkPaid(); });
    await settle();
    expect(AppDialog.alert).toHaveBeenCalledWith("No se marcó como pagado", "Revisa tu conexión e inténtalo de nuevo.");
    act(() => tree.unmount());
  });

  it("los títulos de «Pagos programados» llevan el total, y «Ver todos» abre Pagos", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ id: "vencida", amountMinor: 80_000 }),
      makeOccurrence({ id: "proxima-1", dueAt: new Date("2026-08-18T15:00:00.000Z"), amountMinor: 900_000 }),
      makeOccurrence({ id: "proxima-2", dueAt: new Date("2026-08-19T15:00:00.000Z"), amountMinor: 85_000 }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(findByText(tree, `Vencidos (1) · ${formatMoney(80_000, "COP")}`)).toHaveLength(1);
    expect(findByText(tree, `Próximos (2) · ${formatMoney(985_000, "COP")}`)).toHaveLength(1);
    act(() => tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Ver todos")!.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("Home", { screen: "Plan", params: { section: "bills" } });

    act(() => useHiddenAmounts.setState({ hidden: true }));
    expect(allCopy(tree)).not.toMatch(/\$\s\d/);
    expect(tree.root.findAll(({ props }) => props.accessibilityLabel === "Próximos (2) · monto oculto").length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("sin presupuestos en riesgo ni obligaciones, esas secciones no aparecen", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(BudgetCard)).toHaveLength(0);
    expect(tree.root.findAllByType(BillCard)).toHaveLength(0);
    expect(findByText(tree, "Insights")).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("movimientos recientes: se muestran y 'Ver más' navega a Movimientos", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-old", occurredAt: new Date("2026-08-05T15:00:00.000Z") }),
      makeTransaction({ id: "tx-new", occurredAt: new Date("2026-08-12T15:00:00.000Z") }),
    ]);
    const tree = await renderScreen();
    await settle();

    const verMas = tree.root
      .findAllByType(AppButton)
      .find((candidate) => candidate.props.title === "Ver historial")!;
    act(() => verMas.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("Home", { screen: "Movimientos" });
    act(() => tree.unmount());
  });

  it("sin movimientos este mes (pero sí en meses anteriores) muestra el texto vacío de la sección", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    // Historial real en julio, nada en agosto: distingue "vacío este mes" de
    // "usuario nuevo sin ningún movimiento jamás" (ese es el empty state
    // progresivo de U-09.2, cubierto en su propio describe más abajo).
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ occurredAt: new Date("2026-07-10T15:00:00.000Z") }),
    ]);
    const tree = await renderScreen();
    await settle();

    expect(findByText(tree, "No hay movimientos en este mes.").length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("incluye el selector de espacio en la cabecera", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(SpaceHeader)).toBeTruthy();
    act(() => tree.unmount());
  });

  it("permite registrar desde las acciones del saldo", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    const tree = await renderScreen();
    await settle();

    const expense = tree.root.findAllByProps({ accessibilityLabel: "Registrar gasto" })
      .find((candidate) => typeof candidate.props.onPress === "function")!;
    act(() => expense.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateTransactionV2", { type: "expense" });
    act(() => tree.unmount());
  });

  it("pull-to-refresh vuelve a pedir los datos de todas las queries", async () => {
    mockedListAccounts.mockResolvedValue([account]);
    const tree = await renderScreen();
    await settle();

    const callsBefore = mockedListTransactions.mock.calls.length;
    const refreshControl = tree.root.findByType(RefreshControl);
    await act(async () => {
      await refreshControl.props.onRefresh();
    });

    expect(mockedListTransactions.mock.calls.length).toBeGreaterThan(callsBefore);
    act(() => tree.unmount());
  });

  describe("HomeV2 — sin movimientos jamás (empty state progresivo)", () => {
    it("con cuenta creada y ningún movimiento, el resumen ofrece registrar uno", async () => {
      mockedListAccounts.mockResolvedValue([account]);
      const tree = await renderScreen();
      await settle();

      expect(findByText(tree, "Registrar movimiento")).toHaveLength(1);
      const flow = tree.root.findByType(FlowOverview);
      act(() => flow.props.onRegister());
      expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateTransactionV2", undefined);
      act(() => tree.unmount());
    });

    it("con obligaciones configuradas (aunque sin movimientos) sí muestra el dashboard", async () => {
      mockedListAccounts.mockResolvedValue([account]);
      mockedListBills.mockResolvedValue([bill]);
      mockedListBillOccurrences.mockResolvedValue([
        makeOccurrence({ dueAt: new Date("2026-08-18T15:00:00.000Z") }),
      ]);
      const tree = await renderScreen();
      await settle();

      expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
      expect(tree.root.findAllByType(BillCard).length).toBeGreaterThan(0);
      act(() => tree.unmount());
    });
  });

  describe("HomeV2 — offline", () => {
    it("con caché disponible muestra OfflineBanner y conserva el dashboard", async () => {
      mockedListAccounts.mockResolvedValue([account]);
      mockedListTransactions.mockResolvedValue([makeTransaction()]);
      const tree = await renderScreen();
      await settle();

      const offlineError = new FirebaseError(
        "unavailable",
        "The service is currently unavailable."
      );
      mockedListAccounts.mockRejectedValue(offlineError);
      await act(async () => {
        await queryClient.invalidateQueries();
        await Promise.resolve();
      });
      await settle();

      expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
      expect(findByText(tree, formatMoney(480_000, "COP")).length).toBeGreaterThan(0);
      act(() => tree.unmount());
    });

    it.each([
      ["cuentas", mockedListAccounts],
      ["movimientos", mockedListTransactions],
      ["aportes", mockedListGoalContributions],
      ["pagos", mockedListBills],
    ])("si faltan %s dice que no hay conexión y deja reintentar, sin saldo parcial ni «no tienes…»", async (_label, source) => {
      mockedListAccounts.mockResolvedValue([account]);
      mockedListTransactions.mockResolvedValue([makeTransaction()]);
      source.mockRejectedValueOnce(new FirebaseError("unavailable", "The service is currently unavailable."));
      const tree = await renderScreen();
      await settle();

      expect(tree.root.findByType(ErrorState).props.message).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
      expect(tree.root.findAllByType(EmptyState)).toHaveLength(0);
      expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(0);
      expect(allCopy(tree)).not.toMatch(/\$/);

      await act(async () => { await tree.root.findByType(ErrorState).props.onRetry(); });
      await settle();
      expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
      act(() => tree.unmount());
    });

    it("mientras faltan los movimientos no enseña el saldo inicial como si fuera el actual", async () => {
      mockedListAccounts.mockResolvedValue([account]);
      mockedListTransactions.mockReturnValue(new Promise(() => {}));
      const tree = await renderScreen();
      await settle();
      expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
      expect(allCopy(tree)).not.toMatch(/\$/);
      act(() => tree.unmount());
    });
  });
});

/** Every text and accessibility label, visible or not. */
const allCopy = (tree: ReturnType<typeof renderer.create>) => tree.root
  .findAll((node) => typeof node.type === "string")
  .flatMap(({ props }) => [props.accessibilityLabel, ...React.Children.toArray(props.children)])
  .filter((part) => typeof part === "string" || typeof part === "number")
  .join(" ");

describe("HomeV2 — cálculo del resumen", () => {
  const dueToday = makeOccurrence({ dueAt: new Date("2026-08-15T20:00:00.000Z") });
  const openHome = async () => {
    mockedListAccounts.mockResolvedValue([account]);
    mockedListTransactions.mockResolvedValue([makeTransaction()]);
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue([dueToday]);
    const tree = await renderScreen();
    await settle();
    expect(findByTextIncluding(tree, "Próximos (1)")).toHaveLength(1);
    return tree;
  };

  it("no se repite en un render sin datos nuevos y sí cuando cambian", async () => {
    const calculate = jest.spyOn(dashboardModule, "buildDashboard");
    const calculateInsights = jest.spyOn(insightsModule, "buildInsights");
    const tree = await openHome();
    calculate.mockClear();
    calculateInsights.mockClear();

    jest.setSystemTime(new Date(NOW.getTime() + 60_000));
    act(() => tree.update(screen()));
    expect(calculate).not.toHaveBeenCalled();
    expect(calculateInsights).not.toHaveBeenCalled();

    mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 77_000 })]);
    await act(async () => { await queryClient.invalidateQueries({ queryKey: ["space", SPACE_ID] }); });
    await settle();
    expect(calculate).toHaveBeenCalled();
    expect(tree.root.findByType(FlowOverview).props.expense).toBe(77_000);
    act(() => tree.unmount());
  });

  it("se actualiza al pasar la medianoche del espacio con Inicio abierto", async () => {
    const tree = await openHome();
    act(() => { jest.advanceTimersByTime(14 * 60 * 60_000 + 60_000); }); // 00:01 en Bogota
    expect(findByTextIncluding(tree, "Vencidos (1)")).toHaveLength(1);
    expect(findByTextIncluding(tree, "Próximos (1)")).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("se actualiza al volver a la app otro día, también con cambio de mes", async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      listeners.push(listener as (state: AppStateStatus) => void);
      return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
    });
    const tree = await openHome();
    jest.setSystemTime(new Date("2026-09-02T15:00:00.000Z"));
    act(() => listeners.forEach((listener) => listener("active")));
    expect(findByTextIncluding(tree, "Vencidos (1)")).toHaveLength(1);
    expect(tree.root.findByType(SelectField).props.value).toBe("2026-09");
    act(() => tree.unmount());
  });
});

it("con los montos ocultos no queda ninguno en Inicio", async () => {
  mockedListAccounts.mockResolvedValue([account]);
  mockedListTransactions.mockResolvedValue([makeTransaction()]);
  const tree = await renderScreen();
  await settle();
  expect(allCopy(tree)).toMatch(/\$\s\d/);
  act(() => useHiddenAmounts.setState({ hidden: true }));
  const screen = allCopy(tree);
  expect(screen).not.toMatch(/\$\s\d/);
  expect(screen).toContain("Saldo actual en cuentas, monto oculto");
  act(() => tree.unmount());
});
