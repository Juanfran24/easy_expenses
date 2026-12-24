import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
// U-04.5: detalle de cuenta nuevo — saldo real (openingBalance + historial
// v2), acciones "Registrar movimiento"/"Transferir", historial filtrado por
// periodo y menú secundario (editar/archivar) que reemplaza los controles
// inline que tenía la lista legada. "Sin asignar" sigue protegida: sin menú
// secundario, igual que antes no tenía botón de archivar ni fila editable.

import React from "react";
import { Animated, AccessibilityInfo, FlatList, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { FirebaseError } from "firebase/app";
import { AppDialog } from "@/src/components/AppDialog";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { DetailAction } from "@/src/components/DetailScene";
import EmptyState from "@/src/components/EmptyState";
import { FilterChip } from "@/src/components/FilterChip";
import { Account } from "@/src/models/Account";
import { FinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts, updateAccount } from "@/src/data/firebase/repositories/accountsRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import AccountDetail from "./index";

jest.setTimeout(15000);

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

let mockRouteParams: { accountId: string } = { accountId: "acc-1" };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
  updateAccount: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactions: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedUpdateAccount = updateAccount as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;

// Mismo patrón que SpaceSwitcher/index.test.tsx: el menú secundario abre un
// BottomSheet, que anima con Animated.timing. Esta pantalla también puede
// montar Skeleton (loading), que anima con Animated.loop(Animated.sequence)
// — sin mockear también `loop`, el `.start` síncrono de arriba reinicia esa
// secuencia de forma síncrona e infinita apenas se monte el estado de carga
// (mismo riesgo documentado en Skeleton/index.test.tsx y Transactions/index.test.tsx).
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

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-1",
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 100000,
  includeInTotal: true,
  sortOrder: 1,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 20000,
  currency: "COP",
  occurredAt: new Date("2026-03-01"),
  accountId: "acc-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-03-01"),
  updatedAt: new Date("2026-03-01"),
  schemaVersion: 2,
  ...overrides,
});

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockRouteParams = { accountId: "acc-1" };
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue([makeAccount()]);
  mockedListTransactions.mockReset().mockResolvedValue([]);
  (listUserSpaceRefs as jest.Mock).mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  (getSpace as jest.Mock).mockReset().mockResolvedValue({ id: "space-1", type: "household", timezone: "America/Bogota" });
  mockedUpdateAccount.mockReset();
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<AccountDetail />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

const menuButtons = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByProps({ accessibilityLabel: "Más opciones de la cuenta" });

const openMenu = (tree: ReturnType<typeof renderer.create>) =>
  act(async () => menuButtons(tree)[0].props.onPress());

const press = (tree: ReturnType<typeof renderer.create>, title: string) =>
  act(async () => tree.root.findAllByType(AppButton).find((button) => button.props.title === title)!.props.onPress());

describe("AccountDetail", () => {
  it("muestra el detalle v2 de la misma cuenta al lector sin acciones de escritura", async () => {
    (listUserSpaceRefs as jest.Mock).mockResolvedValue([{ spaceId: "space-1", role: "viewer" }]);
    mockedListTransactions.mockResolvedValue([makeTransaction({ payee: "Mercado QA" })]);
    const tree = await renderScreen();
    expect(menuButtons(tree)).toHaveLength(0);
    const texts = tree.root.findAllByType(Text).map(({ props }) => props.children);
    expect(texts).toContain("Nequi");
    expect(texts).toContain("Mercado QA");
    expect(texts.some((text) => typeof text === "string" && text.includes("80.000"))).toBe(true);
    expect(tree.root.findAllByType(DetailAction)).toHaveLength(0);
    expect(tree.root.findAllByType(AppButton)).toHaveLength(0);
    act(() => tree.unmount());
  });
  it("muestra el saldo calculado a partir del saldo inicial y las transacciones posted", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-1", type: "expense", amountMinor: 20000 }),
      makeTransaction({ id: "tx-2", type: "income", amountMinor: 5000, status: "pending" }),
    ]);

    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    // 100.000 (inicial) - 20.000 (gasto posted) + 0 (ingreso pending no cuenta) = 80.000
    expect(texts.some((c) => typeof c === "string" && c.includes("80.000"))).toBe(true);
    act(() => tree.unmount());
  });

  it("un movimiento anulado se marca, porque no cuenta en el saldo", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-1", payee: "Mercado" }),
      makeTransaction({ id: "tx-2", payee: "Internet", status: "void" }),
    ]);
    const tree = await renderScreen();
    const texts = tree.root.findAllByType(Text).map(({ props }) => props.children);
    expect(texts.filter((text) => text === "Anulado")).toHaveLength(1);
    expect(texts.some((text) => typeof text === "string" && text.includes("80.000"))).toBe(true);
    act(() => tree.unmount());
  });

  it("'Registrar movimiento' navega a CreateTransactionV2", async () => {
    const tree = await renderScreen();

    const button = tree.root.findAllByType(DetailAction).find((b) => b.props.label === "Registrar movimiento")!;
    await act(async () => {
      button.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateTransactionV2", { accountId: "acc-1" });
    act(() => tree.unmount());
  });

  it("tiene una sola acción: transferir se elige dentro del formulario", async () => {
    const tree = await renderScreen();
    expect(tree.root.findAllByType(DetailAction)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("el historial respeta el filtro de periodo activo", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-dentro", occurredAt: new Date() }),
      makeTransaction({ id: "tx-fuera", occurredAt: new Date("2020-01-01") }),
    ]);

    const tree = await renderScreen();
    await act(async () => {});

    const thisMonthChip = tree.root.findAllByType(FilterChip).find((c) => c.props.label === "Este mes")!;
    await act(async () => {
      thisMonthChip.props.onPress();
    });

    // No hay forma directa de leer las filas sin acoplarse a su estructura
    // interna, pero el EmptyState de "sin movimientos" NO debe aparecer
    // (tx-dentro sigue visible) mientras que tx-fuera (2020) sale del rango.
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Sin movimientos en este periodo.");
    act(() => tree.unmount());
  });

  it("cuenta 'Sin asignar' no muestra el botón de más opciones", async () => {
    mockRouteParams = { accountId: "unassigned" };
    mockedListAccounts.mockResolvedValue([makeAccount({ id: "unassigned", name: "Sin asignar", type: "cash" })]);

    const tree = await renderScreen();

    expect(menuButtons(tree)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("el menú secundario permite editar (navega a CreateAccount con los datos)", async () => {
    const tree = await renderScreen();

    await openMenu(tree);

    const editButton = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Editar cuenta")!;
    await act(async () => {
      editButton.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      "CreateAccount",
      expect.objectContaining({ account: expect.objectContaining({ id: "acc-1", name: "Nequi" }) })
    );
    act(() => tree.unmount());
  });

  it("archivar desde el menú secundario pide confirmación y llama a updateAccount con archivedAt", async () => {
    mockedUpdateAccount.mockResolvedValue({ id: "acc-1", archivedAt: new Date() });

    const tree = await renderScreen();

    await openMenu(tree);
    await press(tree, "Archivar cuenta");
    await press(tree, "Archivar");

    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "acc-1",
      expect.objectContaining({ archivedAt: expect.any(Date) })
    );
    act(() => tree.unmount());
  });

  it.each([
    { archivedAt: null, menu: "Archivar cuenta", confirm: "Archivar", title: "No se pudo archivar la cuenta" },
    { archivedAt: new Date("2026-02-01"), menu: "Restaurar cuenta", confirm: "Restaurar", title: "No se pudo restaurar la cuenta" },
  ])("si falla «$menu» cierra la confirmación y lo avisa", async ({ archivedAt, menu, confirm, title }) => {
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
    mockedListAccounts.mockResolvedValue([makeAccount({ archivedAt })]);
    mockedUpdateAccount.mockRejectedValue(new Error("unavailable"));

    const tree = await renderScreen();
    await openMenu(tree);
    await press(tree, menu);
    await press(tree, confirm);

    expect(alert).toHaveBeenCalledWith(title, "La cuenta sigue como estaba. Revisa tu conexión e inténtalo de nuevo.");
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    alert.mockRestore();
    act(() => tree.unmount());
  });

  it("si el servidor no confirma a tiempo, no afirma que la cuenta siga igual", async () => {
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => undefined);
    const error = new UnconfirmedWriteError(new Promise(() => {}));
    mockedUpdateAccount.mockRejectedValue(error);
    const tree = await renderScreen();
    await openMenu(tree);
    await press(tree, "Archivar cuenta");
    await press(tree, "Archivar");
    expect(alert).toHaveBeenCalledWith("Cambio sin confirmar", error.message);
    alert.mockRestore();
    act(() => tree.unmount());
  });

  it("sin red y sin los movimientos no enseña un saldo incompleto", async () => {
    mockedListTransactions.mockRejectedValueOnce(new FirebaseError("unavailable", "offline"));
    const tree = await renderScreen();
    const texts = () => tree.root.findAllByType(Text).map(({ props }) => props.children);
    expect(texts()).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(texts().join(" ")).not.toMatch(/\$/);
    await press(tree, "Reintentar");
    expect(texts()).toContain("Nequi");
    act(() => tree.unmount());
  });

  it("sin red conserva la cuenta ya cargada", async () => {
    const tree = await renderScreen();
    mockedListAccounts.mockRejectedValue(new FirebaseError("unavailable", "offline"));
    await act(async () => { await queryClient.invalidateQueries(); });
    expect(tree.root.findAllByType(Text).map(({ props }) => props.children)).toContain("Nequi");
    act(() => tree.unmount());
  });

  it("con un historial largo pinta solo las filas cercanas y conserva cabecera y filtros", async () => {
    mockedListTransactions.mockResolvedValue(
      Array.from({ length: 300 }, (_, index) => makeTransaction({ id: `tx-${index}`, payee: `Compra ${index}` }))
    );

    const tree = await renderScreen();
    await act(async () => {});

    const list = tree.root.findByType(FlatList);
    expect(list.props.data).toHaveLength(300);
    const rows = list.findAllByType(Text).filter(({ props }) => /^Compra \d+$/.test(String(props.children)));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(60);
    expect(list.findAllByType(FilterChip).map(({ props }) => props.label)).toEqual(["Todos", "Este mes", "Mes anterior", "Últimos 30 días"]);
    expect(list.findAllByType(DetailAction)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("sin movimientos muestra el estado vacío debajo de los filtros", async () => {
    const tree = await renderScreen();
    await act(async () => {});
    const list = tree.root.findByType(FlatList);
    expect(list.findByType(EmptyState).props.title).toBe("Sin movimientos en este periodo.");
    expect(list.findAllByType(FilterChip)).toHaveLength(4);
    act(() => tree.unmount());
  });

  it("un accountId que no resuelve ninguna cuenta muestra ErrorState en vez de quedarse cargando para siempre", async () => {
    mockRouteParams = { accountId: "no-existe" };

    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No encontramos esta cuenta.");
    act(() => tree.unmount());
  });
});

it("con los montos ocultos no enseña el saldo ni los movimientos", async () => {
  mockedListTransactions.mockResolvedValue([makeTransaction({ amountMinor: 20000 })]);
  const tree = await renderScreen();
  // Todo lo que se ve o se lee en voz alta, sin las props internas de la lista.
  const shown = () => tree.root.findAll(({ type }) => typeof type === "string")
    .flatMap(({ props }) => [props.accessibilityLabel, props.children].flat())
    .filter((value) => typeof value === "string").join("");
  expect(shown().match(/\$\s\d/g)).toHaveLength(2);
  act(() => useHiddenAmounts.setState({ hidden: true }));
  expect(shown()).not.toMatch(/\$\s\d/);
  act(() => tree.unmount());
});
