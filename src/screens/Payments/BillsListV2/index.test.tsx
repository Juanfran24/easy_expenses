// S-06.3/U-06.1: mismo patrón de pruebas que TransactionsListV2/index.test.tsx
// (S-05.6) — repositorios mockeados, no los hooks; store/QueryClient reales
// de prueba.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import Typography from "@/src/components/Typography";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { SelectField } from "@/src/components/SelectField";
import { PlanAddButton } from "../PlanAddButton";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { ErrorState } from "@/src/components/ErrorState";
import { EmptyState } from "@/src/components/EmptyState";
import Skeleton from "@/src/components/Skeleton";
import BillCard from "@/src/components/BillCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import { formatMoney } from "@/src/domain/money";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { Space } from "@/src/models/Space";
import { SpaceRef } from "@/src/models/Space";
import { Bill, serializeBill } from "@/src/models/Bill";
import { BillOccurrence, serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { listBills } from "@/src/data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import {
  ArchivedBillReferenceError,
  payBillOccurrence,
  undoBillOccurrencePayment,
} from "@/src/data/firebase/repositories/billPaymentsRepository";
import BillsListV2 from "./index";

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
jest.mock("@/src/data/firebase/repositories/billsRepository", () => ({
  listBills: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  listBillOccurrences: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/householdBillsRepository", () => ({
  manageHouseholdBill: jest.fn(),
}));
jest.mock("@/src/data/firebase/householdFunctions", () => ({
  newHouseholdRequestId: () => "pay-household-request",
}));
jest.mock("@/src/features/notifications/householdBillReminders", () => ({
  reconcileHouseholdBillReminders: jest.fn().mockResolvedValue(undefined),
  clearHouseholdBillReminders: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  payBillOccurrence: jest.fn(),
  undoBillOccurrencePayment: jest.fn(),
  ArchivedBillReferenceError: class extends Error {},
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo documentado en
// TransactionsListV2/index.test.tsx): sin mockearlos, arrastran
// src/database y su AsyncStorage nativo.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListBills = listBills as jest.Mock;
const mockedListBillOccurrences = listBillOccurrences as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedPayBillOccurrence = payBillOccurrence as jest.Mock;
const mockedUndoBillOccurrencePayment = undoBillOccurrencePayment as jest.Mock;

const SPACE_ID = "space-1";
const TZ = "America/Bogota";
const now = new Date("2026-08-15T01:00:00Z"); // Aún es 14 de agosto en Bogotá.

const testSpace: Space = {
  id: SPACE_ID,
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: TZ,
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const testSpaceRef: SpaceRef = { spaceId: SPACE_ID, role: "owner" };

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
  name: "Vivienda",
  type: "expense",
  icon: "home",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-1",
  defaultAccountId: "acc-1",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: TZ,
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const makeOccurrence = (overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 1_500_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const paidSameMinute = [
  makeOccurrence({ id: "occ-paid-older", status: "paid", dueAt: new Date("2026-05-21T01:00:00Z"), paidAt: now, linkedTransactionId: "tx-older" }),
  makeOccurrence({ id: "occ-paid", status: "paid", dueAt: new Date("2026-08-13T01:00:00Z"), paidAt: now, linkedTransactionId: "tx-paid" }),
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.useFakeTimers({ now });
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue([makeAccount()]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([makeCategory()]);
  mockedListBills.mockReset().mockResolvedValue([makeBill()]);
  mockedListBillOccurrences.mockReset().mockResolvedValue([]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([testSpaceRef]);
  mockedGetSpace.mockReset().mockResolvedValue(testSpace);
  mockedPayBillOccurrence.mockReset();
  mockedUndoBillOccurrencePayment.mockReset();
  mockNavigation.navigate.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const renderScreen = async (canCreate = true) => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <ThemeProvider><BillsListV2 canCreate={canCreate} /></ThemeProvider>
      </SafeAreaProvider>,
      queryClient
    ));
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

const groupHeadingTexts = (tree: renderer.ReactTestRenderer): React.ReactNode[] =>
  tree.root
    .findAllByType(Typography.TitleMedium)
    .filter((instance) => instance.props.accessibilityRole === "header")
    .map((instance: ReactTestInstance) => instance.props.children);

const cardIds = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAllByType(BillCard).map(({ props }) => props.occurrence.id);
const findText = (tree: renderer.ReactTestRenderer, value: string) =>
  tree.root.findAllByType(Text).find(({ props }) => props.children === value);
// The button names its payment for screen readers, so tests look for the visible title.
const payButton = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Marcar pagado")!;

const findButton = (tree: renderer.ReactTestRenderer, label: string) =>
  tree.root.find(({ props }) => props.accessibilityRole === "button"
    && props.accessibilityLabel === label && typeof props.onPress === "function");
const filter = (tree: renderer.ReactTestRenderer, label: string) =>
  tree.root.findAllByType(SelectField).find(({ props }) => props.label === label)!;
const select = (tree: renderer.ReactTestRenderer, option: string) => act(() => {
  const field = tree.root.findAllByType(SelectField)
    .find(({ props }) => props.options.some((item: { label: string }) => item.label === option))!;
  field.props.onChange(field.props.options.find((item: { label: string }) => item.label === option).value);
});

describe("BillsListV2 — estados de carga", () => {
  it("muestra skeleton mientras cargan espacio, cuentas, categorías, bills y ocurrencias", async () => {
    mockedListUserSpaceRefs.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("muestra ErrorState con reintento si falla la carga de ocurrencias", async () => {
    mockedListBillOccurrences.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('sin obligaciones muestra "No tienes pagos programados."', async () => {
    mockedListBills.mockResolvedValue([]);
    const tree = await renderScreen();
    await settle();

    const empty = tree.root.findAllByType(EmptyState);
    expect(empty).toHaveLength(1);
    expect(empty[0].props.title).toBe("No tienes pagos programados.");
    act(() => tree.unmount());
  });
});

describe("BillsListV2 — agrupación", () => {
  it("muestra la pendiente más antigua por Bill, en Vencidos, Para hoy y Próximos según la zona del espacio", async () => {
    mockedListBills.mockResolvedValue([
      makeBill({ recurrence: { frequency: "monthly", interval: 2, startsAt: now } }),
      makeBill({ id: "bill-2" }),
      makeBill({ id: "bill-3" }),
    ]);
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ id: "occ-overdue-later", dueAt: new Date("2026-08-12T12:00:00Z") }),
      makeOccurrence({ id: "occ-future-copy", dueAt: new Date("2026-09-01T12:00:00Z") }),
      makeOccurrence({ id: "occ-due", billId: "bill-2", dueAt: new Date("2026-08-14T12:00:00Z") }),
      makeOccurrence({ id: "occ-scheduled", billId: "bill-3", dueAt: new Date("2026-09-01T12:00:00Z") }),
      makeOccurrence({ id: "occ-overdue", dueAt: new Date("2026-08-10T12:00:00Z") }),
      ...paidSameMinute,
      makeOccurrence({ id: "occ-skipped", status: "skipped" }),
      makeOccurrence({ id: "occ-skipped-older", status: "skipped", dueAt: new Date("2026-04-20T17:00:00Z") }),
    ]);

    const tree = await renderScreen();
    await settle();

    expect(findButton(tree, "Estado: Pendientes")).toBeDefined();
    expect(findText(tree, "Repetición: todas")).toBeDefined();
    expect(groupHeadingTexts(tree)).toEqual(["Vencidos", "Para hoy", "Próximos"]);
    expect(cardIds(tree)).toEqual(["occ-overdue", "occ-due", "occ-scheduled"]);
    expect(findText(tree, "2 cuotas vencidas")).toBeDefined();
    expect(findText(tree, "Vence hoy")).toBeDefined();
    expect(findText(tree, "Nequi · Vivienda · Cada 2 meses")).toBeDefined();
    expect(findText(tree, "Nequi · Vivienda")).toBeDefined();

    select(tree, "Mensual");
    expect(findText(tree, "Repetición: mensual")).toBeDefined();
    expect(cardIds(tree)).toEqual(["occ-overdue"]);
    select(tree, "Historial");
    expect(filter(tree, "Estado").props.value).toBe("history");
    expect(filter(tree, "Repetición").props.value).toBe("monthly");
    expect(groupHeadingTexts(tree)).toEqual(["Pagados", "Omitidos"]);
    expect(cardIds(tree)).toEqual(["occ-paid-older", "occ-paid", "occ-skipped-older", "occ-skipped"]);
    expect(tree.root.findAllByType(AppButton).map(({ props }) => props.title)).not.toContain("Marcar pagado");

    select(tree, "Semanal");
    expect(tree.root.findByType(EmptyState).props.title).toBe("No hay resultados para esta repetición.");
    select(tree, "Todas");
    expect(cardIds(tree)).toHaveLength(4);

    act(() => tree.unmount());
  });

  it("no renderiza un encabezado de grupo sin ocurrencias", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ id: "occ-scheduled", dueAt: new Date("2026-09-01T12:00:00Z") }),
    ]);

    const tree = await renderScreen();
    await settle();

    const texts = groupHeadingTexts(tree);
    expect(texts).toEqual(["Próximos"]);
    expect(tree.root.findAllByType(BillCard)).toHaveLength(1);

    act(() => tree.unmount());
  });

  it("pasa el nombre de cuenta y categoría resueltos a BillCard", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);

    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(BillCard);
    expect(card.props.accountName).toBe("Nequi");
    expect(card.props.categoryName).toBe("Vivienda");
    expect(card.props.timezone).toBe(TZ);

    act(() => tree.unmount());
  });

  it("si solo hay historial, distingue que no quedan pendientes y mantiene el historial accesible", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence({ status: "paid", paidAt: now })]);
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(EmptyState).props.title).toBe("No tienes pagos pendientes.");
    select(tree, "Historial");
    expect(cardIds(tree)).toEqual(["occ-1"]);
    act(() => tree.unmount());
  });
});

describe("BillsListV2 — navegación al formulario (S-06.4)", () => {
  it('"Nuevo pago" abre CreateBillV2 sin parámetros', async () => {
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findByType(PlanAddButton).findAllByProps({ accessibilityLabel: "Nuevo pago" }).length).toBeGreaterThan(0);
    act(() => tree.root.findByType(PlanAddButton).props.onPress());

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", undefined);
    act(() => tree.unmount());
  });

  it("no ofrece el botón cuando no se permite crear", async () => {
    const tree = await renderScreen(false);
    await settle();

    expect(tree.root.findAllByType(PlanAddButton)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("el viewer puede abrir el detalle de pagos en Pendientes e Historial, sin marcar ni deshacer", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence(), ...paidSameMinute]);
    const tree = await renderScreen(false);
    await settle();

    for (const tab of ["Pendientes", "Historial"]) {
      if (tab === "Historial") select(tree, tab);
      const card = tree.root.findAllByType(BillCard)[0];
      expect(card).toBeDefined();
      expect(card.props.onMarkPaid).toBeUndefined();
      expect(card.props.onUndo).toBeUndefined();
      expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
      act(() => card.props.onPress());
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith("CreateBillV2", expect.objectContaining({
        occurrence: expect.objectContaining({ id: card.props.occurrence.id }),
      }));
    }
    expect(mockedPayBillOccurrence).not.toHaveBeenCalled();
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it.each(["viewer", "otro espacio"] as const)("no deshace un pago con una confirmación retenida tras pasar a %s", async (change) => {
    mockedListBillOccurrences.mockResolvedValue(paidSameMinute);
    const tree = await renderScreen();
    await settle();
    select(tree, "Historial");
    act(() => tree.root.findAllByType(BillCard)[0].props.onUndo());
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);
    const confirm = tree.root.findByType(ConfirmDialog).props.onConfirm;

    await act(async () => {
      if (change === "viewer") queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: testSpace, role: "viewer" }]);
      else seedStore({ activeSpaceId: "space-2" });
    });
    await settle();
    expect(tree.root.findAllByType(ConfirmDialog).some(({ props }) => props.visible)).toBe(false);
    act(() => confirm());
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("tocar una tarjeta navega a CreateBillV2 con el Bill/BillOccurrence serializados", async () => {
    const bill = makeBill();
    const occurrence = makeOccurrence();
    mockedListBillOccurrences.mockResolvedValue([occurrence]);

    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(BillCard);
    act(() => card.props.onPress());

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", {
      bill: serializeBill(bill),
      occurrence: serializeBillOccurrence(occurrence),
    });
    act(() => tree.unmount());
  });
});

describe("BillsListV2 - Marcar pagado / Deshacer pago (S-06.5, U-06.3)", () => {
  it("paga desde Hogar por la función con los datos de la cuota mostrada", async () => {
    mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
    const occurrence = makeOccurrence();
    mockedListBillOccurrences.mockResolvedValue([occurrence]);
    const call = jest.mocked(manageHouseholdBill).mockResolvedValue({
      occurrenceId: occurrence.id, transactionId: "tx-household",
    });
    const tree = await renderScreen();
    await settle();
    await act(async () => { payButton(tree).props.onPress(); });
    await settle();
    expect(call).toHaveBeenCalledWith(expect.objectContaining({
      action: "pay", spaceId: SPACE_ID, occurrenceId: occurrence.id,
      expectedAmountMinor: occurrence.amountMinor, expectedDueAt: occurrence.dueAt.toISOString(),
    }));
    expect(mockedPayBillOccurrence).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
  it('"Marcar pagado" en una ocurrencia scheduled ejecuta el batch directo, sin abrir ConfirmDialog', async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockResolvedValue({ occurrenceId: "occ-1", transactionId: "tx-1" });

    const tree = await renderScreen();
    await settle();

    await act(async () => {
      payButton(tree).props.onPress();
      await Promise.resolve();
    });

    expect(mockedPayBillOccurrence).toHaveBeenCalledWith("space-1", "u1", {
      occurrenceId: "occ-1",
    });
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("paga solo el vencimiento mostrado y avanza al siguiente al invalidarse y recargarse las ocurrencias", async () => {
    const oldest = makeOccurrence({ id: "oldest", dueAt: new Date("2026-08-08T12:00:00Z") });
    const next = makeOccurrence({ id: "next", dueAt: new Date("2026-08-10T12:00:00Z") });
    const future = makeOccurrence({ id: "future" });
    mockedListBillOccurrences.mockResolvedValue([future, next, oldest]);
    mockedPayBillOccurrence.mockImplementation(async () => {
      mockedListBillOccurrences.mockResolvedValue([future, next, { ...oldest, status: "paid", paidAt: now }]);
      return { occurrenceId: oldest.id, transactionId: "tx-1" };
    });
    const tree = await renderScreen();
    await settle();

    expect(cardIds(tree)).toEqual(["oldest"]);
    expect(findText(tree, "2 cuotas vencidas")).toBeDefined();
    await act(async () => {
      payButton(tree).props.onPress();
    });
    await settle();

    expect(mockedPayBillOccurrence).toHaveBeenCalledTimes(1);
    expect(mockedPayBillOccurrence).toHaveBeenCalledWith(SPACE_ID, "u1", { occurrenceId: oldest.id });
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(cardIds(tree)).toEqual(["next"]);
    expect(findText(tree, "2 cuotas vencidas")).toBeUndefined();
    act(() => tree.unmount());
  });

  it('un fallo al marcar pagado muestra una alerta y conserva la obligación como programada', async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockRejectedValue(new Error("boom"));
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    await act(async () => {
      payButton(tree).props.onPress();
      await Promise.resolve();
    });
    await settle();

    expect(alertSpy).toHaveBeenCalledWith(
      "Error",
      "No se pudo marcar como pagado. Inténtalo de nuevo."
    );
    act(() => tree.unmount());
  });

  it("si la cuenta está archivada, dice qué cambiar en lugar de pedir otro intento", async () => {
    const message = "La cuenta Nequi está archivada. Edita el pago y elige otra.";
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockRejectedValue(new ArchivedBillReferenceError(message));
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();
    await act(async () => { payButton(tree).props.onPress(); });
    await settle();

    expect(alertSpy).toHaveBeenCalledWith("Error", message);
    act(() => tree.unmount());
  });

  it('"Deshacer pago" abre ConfirmDialog nombrando la obligación y el monto, sin ejecutar el batch hasta confirmar', async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);

    const tree = await renderScreen();
    await settle();
    select(tree, "Historial");

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    expect(dialog.props.visible).toBe(true);
    expect(dialog.props.message).toContain("Arriendo");
    expect(dialog.props.message).toContain("anulará el movimiento vinculado");
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();

    act(() => tree.unmount());
  });

  it("distingue cuotas pagadas el mismo minuto y confirma deshacer solo la segunda", async () => {
    const [first, second] = paidSameMinute;
    const bill = makeBill({ recurrence: { frequency: "monthly", interval: 1, startsAt: first.dueAt } });
    mockedListBills.mockResolvedValue([bill]);
    mockedListBillOccurrences.mockResolvedValue(paidSameMinute);
    mockedUndoBillOccurrencePayment.mockImplementation(async () => {
      mockedListBillOccurrences.mockResolvedValue([
        first,
        { ...second, status: "scheduled", paidAt: null, linkedTransactionId: null },
      ]);
      return { occurrenceId: second.id, transactionId: second.linkedTransactionId };
    });

    const tree = await renderScreen();
    await settle();
    select(tree, "Historial");
    expect(cardIds(tree)).toEqual([first.id, second.id]);

    const reviewButtons = tree.root.findAllByType(BillCard).map((card) =>
      card.find(({ props }) => props.accessibilityRole === "button"
        && props.accessibilityHint === "Revisa este pago programado" && typeof props.onPress === "function")
    );
    const reviewDates = reviewButtons.map((review) => {
      const texts = review.findAllByType(Text).map(({ props }) => props.children);
      return {
        paid: texts.find((text) => typeof text === "string" && text.startsWith("Pagado el")),
        due: texts.find((text) => typeof text === "string" && text.startsWith("Vencimiento original:")),
      };
    });
    expect(reviewDates).toEqual([
      { paid: "Pagado el 14 de ago.", due: "Vencimiento original: 20 may. 2026" },
      { paid: reviewDates[0].paid, due: "Vencimiento original: 12 ago. 2026" },
    ]);

    act(() => reviewButtons[1].props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", {
      bill: serializeBill(bill),
      occurrence: serializeBillOccurrence(second),
    });

    const undoLabel = (due: string) => `Deshacer pago de ${bill.name}. ${due}`;
    expect(findButton(tree, undoLabel(reviewDates[0].due))).toBeDefined();
    act(() => findButton(tree, undoLabel(reviewDates[1].due)).props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    expect(dialog.props.visible).toBe(true);
    expect(dialog.props.message).toContain(`"${bill.name}" por ${formatMoney(second.amountMinor, bill.currency)}`);
    expect(dialog.props.message).toContain(reviewDates[1].due);
    expect(dialog.props.message).not.toContain(reviewDates[0].due);
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();
    await act(async () => {
      dialog.props.onConfirm();
      await Promise.resolve();
    });
    await settle();

    expect(mockedUndoBillOccurrencePayment).toHaveBeenCalledTimes(1);
    expect(mockedUndoBillOccurrencePayment).toHaveBeenCalledWith(SPACE_ID, "u1", {
      occurrenceId: second.id,
    });
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    expect(cardIds(tree)).toEqual([first.id]);
    expect(findText(tree, reviewDates[0].due)).toBeDefined();

    act(() => tree.unmount());
  });

  it("cancelar el diálogo lo cierra sin ejecutar el batch", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);

    const tree = await renderScreen();
    await settle();
    select(tree, "Historial");

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    act(() => dialog.props.onCancel());

    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();

    act(() => tree.unmount());
  });

  it("un fallo al deshacer cierra la confirmación y muestra el error, una ventana a la vez", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);
    mockedUndoBillOccurrencePayment.mockRejectedValue(new Error("boom"));
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();
    select(tree, "Historial");

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    await act(async () => {
      dialog.props.onConfirm();
      await Promise.resolve();
    });
    await settle();

    expect(alertSpy).toHaveBeenCalledWith(
      "Error",
      "No se pudo deshacer el pago. Inténtalo de nuevo."
    );
    expect(tree.root.findAllByType(ConfirmDialog).some((node) => node.props.visible)).toBe(false);

    act(() => tree.unmount());
  });
});

describe("BillsListV2 — layout responsivo", () => {
  it("los dos filtros caben en una fila que puede partirse y anuncian su selección", async () => {
    const tree = await renderScreen();
    await settle();

    const wrappingRows = tree.root.findAllByType(View).filter((view) => (
      StyleSheet.flatten(view.props.style)?.flexWrap === "wrap"
      && view.findAllByType(SelectField).length > 0
    ));
    expect(wrappingRows.at(-1)!.findAllByType(SelectField)).toHaveLength(2);
    expect(findButton(tree, "Repetición: Todas").props.accessibilityState.expanded).toBe(false);

    act(() => tree.unmount());
  });
});

describe("BillsListV2 — offline", () => {
  it("con caché disponible muestra OfflineBanner en vez de bloquear la pantalla", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence({ id: "occ-1" })]);
    const tree = await renderScreen();
    await settle();

    // Segunda carga (refetch) falla por conectividad; los datos previos se
    // conservan (anexo §7.1: "offline con caché: mostrar banner y datos
    // guardados").
    const offlineError = new FirebaseError("unavailable", "The service is currently unavailable.");
    mockedListBillOccurrences.mockRejectedValue(offlineError);
    await act(async () => {
      await queryClient.invalidateQueries();
      await Promise.resolve();
    });
    await settle();

    expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
    expect(tree.root.findAllByType(BillCard).length).toBeGreaterThan(0);

    act(() => tree.unmount());
  });
});
