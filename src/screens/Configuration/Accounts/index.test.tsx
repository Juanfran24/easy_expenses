// U-04.5: redisño de la lista de Cuentas sobre tokens/primitivas — cuentas
// agrupadas por tipo (no reordenamiento manual, decisión confirmada con el
// usuario), total del espacio con saldo real (S-04.5), filtro de
// archivadas y tarjetas que navegan al detalle nuevo (AccountDetail).

import React from "react";
import { FirebaseError } from "firebase/app";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { Account } from "@/src/models/Account";
import { Space, SpaceRef } from "@/src/models/Space";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import Accounts from "./index";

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

// Primer render de este árbol (ScreenScaffold/AppTopBar/SpaceSwitcher/
// AccountCard/FilterChip/EmptyState/ErrorState/Skeleton juntos): el costo
// de transformar/requerir todo eso se atribuye al primer test que renderiza
// la pantalla y supera el timeout por-test por defecto (5000ms) aunque el
// archivo completo corra en unos segundos.
jest.setTimeout(15000);

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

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
  id: "acc-x",
  name: "Cuenta",
  type: "cash",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const accounts: Account[] = [
  makeAccount({ id: "unassigned", name: "Sin asignar", type: "cash", sortOrder: 0 }),
  makeAccount({
    id: "acc-1",
    name: "Nequi",
    type: "wallet",
    sortOrder: 1,
    color: "#37CAA0",
    openingBalanceMinor: 100000,
  }),
  makeAccount({
    id: "acc-2",
    name: "Ahorros",
    type: "savings",
    sortOrder: 2,
    openingBalanceMinor: 50000,
    archivedAt: new Date("2026-02-01"),
  }),
];

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(accounts);
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" } as SpaceRef]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<Accounts />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

describe("Accounts", () => {
  it("deja consultar las cuentas a un lector sin ofrecer el alta", async () => {
    mockedListUserSpaceRefs.mockResolvedValue([{ spaceId: "space-1", role: "viewer" }]);
    mockedGetSpace.mockResolvedValue({ ...personalSpace, name: "Hogar QA", type: "household" });
    const tree = await renderScreen();
    expect(tree.root.findAllByType(Text).some(({ props }) => props.children === "Nequi")).toBe(true);
    expect(tree.root.findAllByProps({ accessibilityLabel: "Agregar cuenta" })).toHaveLength(0);
    act(() => tree.unmount());
  });
  it("agrupa las cuentas activas por tipo y muestra el total del espacio", async () => {
    mockedListTransactions.mockResolvedValue([{ id: "tx-1", accountId: "unassigned", status: "voided" }]);
    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Sin asignar");
    expect(texts).toContain("Nequi");
    expect(texts).toContain("Efectivo"); // encabezado de grupo
    expect(texts).toContain("Billetera digital"); // encabezado de grupo
    // «Sin asignar» aparece por su movimiento; anulado, no cambia el total.
    expect(texts.some((c) => typeof c === "string" && c.includes("100.000"))).toBe(true);
    act(() => tree.unmount());
  });

  it("la cuenta automática no aparece ni se cuenta hasta que tenga un movimiento", async () => {
    const tree = await renderScreen();
    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Sin asignar");
    expect(texts).toContain("1 cuenta activa · COP");
    act(() => tree.unmount());
  });

  it("las cuentas archivadas no aparecen por defecto", async () => {
    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Ahorros");
    act(() => tree.unmount());
  });

  it("activar el filtro 'Archivadas' muestra solo las cuentas archivadas, con su contador", async () => {
    const tree = await renderScreen();

    const filterChip = tree.root.findByProps({ testID: "filter-chip-archived" });
    await act(async () => {
      filterChip.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Archivadas (1)");
    expect(texts).toContain("Ahorros");
    expect(texts).not.toContain("Nequi");
    act(() => tree.unmount());
  });

  it("tocar una tarjeta navega a AccountDetail con el id de la cuenta", async () => {
    const tree = await renderScreen();

    const label = tree.root.findAllByType(Text).find((t) => t.props.children === "Nequi")!;
    let current = label.parent;
    while (current && current.type !== PressableType) current = current.parent;

    await act(async () => {
      current!.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("AccountDetail", { accountId: "acc-1" });
    act(() => tree.unmount());
  });

  it("'Agregar cuenta' navega a CreateAccount sin parámetros", async () => {
    const tree = await renderScreen();

    const button = tree.root.findAllByType(PressableType).find(({ props }) => props.accessibilityLabel === "Agregar cuenta");
    expect(button).toBeDefined();
    await act(async () => {
      button!.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateAccount", {});
    act(() => tree.unmount());
  });

  it("oculta el filtro de archivadas cuando no hay cuentas archivadas", async () => {
    mockedListAccounts.mockResolvedValue(accounts.slice(0, 2));
    const tree = await renderScreen();
    expect(tree.root.findAllByProps({ testID: "filter-chip-archived" })).toHaveLength(0);
    act(() => tree.unmount());
  });

  it.each([
    ["las cuentas", mockedListAccounts],
    ["los movimientos", mockedListTransactions],
  ])("sin red y sin %s no enseña un saldo ni dice que no hay cuentas", async (_label, source) => {
    source.mockRejectedValueOnce(new FirebaseError("unavailable", "offline"));
    const tree = await renderScreen();
    const texts = () => tree.root.findAllByType(Text).map(({ props }) => props.children);
    expect(texts()).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(texts()).toContain("Saldo no disponible");
    expect(texts()).not.toContain("Aún no tienes cuentas.");
    expect(texts().join(" ")).not.toMatch(/\$/);

    await act(async () => { tree.root.findAllByType(AppButton).find(({ props }) => props.title === "Reintentar")!.props.onPress(); });
    expect(texts()).toContain("Nequi");
    act(() => tree.unmount());
  });

  it("sin red conserva las cuentas y el saldo ya cargados", async () => {
    const tree = await renderScreen();
    const before = tree.root.findAllByType(Text).map(({ props }) => props.children);
    mockedListAccounts.mockRejectedValue(new FirebaseError("unavailable", "offline"));
    await act(async () => { await queryClient.invalidateQueries({ queryKey: queryKeys.accounts("space-1") }); });
    expect(tree.root.findAllByType(Text).map(({ props }) => props.children)).toEqual(before);
    act(() => tree.unmount());
  });

  it("un error de carga muestra ErrorState con reintento", async () => {
    mockedListAccounts.mockReset().mockRejectedValue(new Error("network"));

    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No pudimos cargar la información. Inténtalo de nuevo.");

    mockedListAccounts.mockResolvedValue(accounts);
    const retryButton = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Reintentar")!;
    await act(async () => {
      retryButton.props.onPress();
    });

    expect(mockedListAccounts).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });
});
