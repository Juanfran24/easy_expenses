// S-04.4: cubre el listado de cuentas — archivar pide confirmación y nunca
// borra (plan §8.1/ADR-0004), la cuenta "Sin asignar" queda protegida
// (igual que una categoría predeterminada: sin botón de archivar, fila no
// editable) y reordenar intercambia `sortOrder` entre dos cuentas.

import React from "react";
import { Alert, Text, TouchableOpacity } from "react-native";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { Account } from "@/src/models/Account";
import { listAccounts, updateAccount } from "@/src/data/firebase/repositories/accountsRepository";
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
  updateAccount: jest.fn(),
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo que
// CategoryManagement/index.test.tsx): sin mockearlos, arrastran
// src/database y su AsyncStorage nativo, no disponible bajo Jest.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedUpdateAccount = updateAccount as jest.Mock;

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
  makeAccount({ id: "unassigned", name: "Sin asignar", sortOrder: 0 }),
  makeAccount({ id: "acc-1", name: "Nequi", type: "wallet", sortOrder: 1, color: "#37CAA0" }),
  makeAccount({
    id: "acc-2",
    name: "Ahorros",
    type: "savings",
    sortOrder: 2,
    archivedAt: new Date("2026-02-01"),
  }),
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(accounts);
  mockedUpdateAccount.mockReset();
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<Accounts />, queryClient));
  });
  return tree;
};

const findAncestorTouchable = (node: ReactTestInstance): ReactTestInstance => {
  let current: ReactTestInstance | null = node;
  while (current && current.type !== TouchableOpacity) {
    current = current.parent;
  }
  if (!current) throw new Error("No se encontró un TouchableOpacity ancestro");
  return current;
};

describe("Accounts", () => {
  it("lista las cuentas ordenadas, con la etiqueta de archivada cuando aplica", async () => {
    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Sin asignar");
    expect(texts).toContain("Nequi");
    expect(texts).toContain("Ahorros");
    expect(texts).toContain("Archivada");
    act(() => tree.unmount());
  });

  it("'Sin asignar' no tiene botón de archivar ni se puede tocar para editar (protegida, como una categoría predeterminada)", async () => {
    const tree = await renderScreen();

    const label = tree.root.findAllByType(Text).find((t) => t.props.children === "Sin asignar")!;
    const row = findAncestorTouchable(label);
    expect(row.props.disabled).toBe(true);

    expect(
      tree.root.findAllByProps({ accessibilityLabel: "Archivar cuenta" }, { deep: false })
    ).toHaveLength(1); // solo "Nequi": "Sin asignar" no la tiene y "Ahorros" ya está archivada (dice "Restaurar")
    act(() => tree.unmount());
  });

  it("archivar pide confirmación y llama a updateAccount con archivedAt, nunca borra", async () => {
    mockedUpdateAccount.mockResolvedValue({ id: "acc-1", archivedAt: new Date() });
    let confirmHandler: (() => void) | undefined;
    jest.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    const tree = await renderScreen();

    const archiveButton = tree.root.findAllByProps(
      { accessibilityLabel: "Archivar cuenta" },
      { deep: false }
    )[0];
    act(() => {
      archiveButton.props.onPress();
    });

    await act(async () => {
      confirmHandler?.();
    });

    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "acc-1",
      expect.objectContaining({ archivedAt: expect.any(Date) })
    );
    act(() => tree.unmount());
  });

  it("restaurar una cuenta archivada llama a updateAccount con archivedAt: null", async () => {
    mockedUpdateAccount.mockResolvedValue({ id: "acc-2", archivedAt: null });
    let confirmHandler: (() => void) | undefined;
    jest.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    const tree = await renderScreen();

    const restoreButton = tree.root.findAllByProps(
      { accessibilityLabel: "Restaurar cuenta" },
      { deep: false }
    )[0];
    act(() => {
      restoreButton.props.onPress();
    });
    await act(async () => {
      confirmHandler?.();
    });

    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "acc-2",
      expect.objectContaining({ archivedAt: null })
    );
    act(() => tree.unmount());
  });

  it("mover una cuenta arriba intercambia sortOrder con la anterior", async () => {
    mockedUpdateAccount.mockResolvedValue({});
    const tree = await renderScreen();

    const moveUpButtons = tree.root.findAllByProps(
      { accessibilityLabel: "Mover cuenta arriba" },
      { deep: false }
    );
    // "Nequi" es la segunda fila (índice 1): moverla arriba la intercambia
    // con "Sin asignar" (índice 0).
    await act(async () => {
      moveUpButtons[1].props.onPress();
    });

    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "acc-1",
      expect.objectContaining({ sortOrder: 0 })
    );
    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "unassigned",
      expect.objectContaining({ sortOrder: 1 })
    );
    act(() => tree.unmount());
  });

  it("la primera cuenta no puede moverse más arriba ni la última más abajo", async () => {
    const tree = await renderScreen();

    const moveUpButtons = tree.root.findAllByProps(
      { accessibilityLabel: "Mover cuenta arriba" },
      { deep: false }
    );
    const moveDownButtons = tree.root.findAllByProps(
      { accessibilityLabel: "Mover cuenta abajo" },
      { deep: false }
    );

    expect(moveUpButtons[0].props.disabled).toBe(true);
    expect(moveDownButtons[moveDownButtons.length - 1].props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  it("'Nueva cuenta' navega a CreateAccount sin parámetros", async () => {
    const tree = await renderScreen();

    const label = tree.root.findAllByType(Text).find((t) => t.props.children === "Nueva cuenta")!;
    const button = findAncestorTouchable(label);
    act(() => {
      button.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateAccount", {});
    act(() => tree.unmount());
  });

  it("un error de carga muestra ErrorState con reintento, no una lista vacía silenciosa", async () => {
    mockedListAccounts.mockReset().mockRejectedValue(new Error("network"));

    let tree!: ReturnType<typeof renderer.create>;
    await act(async () => {
      tree = renderer.create(withQueryClient(<Accounts />, queryClient));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("No pudimos cargar tus cuentas.");

    mockedListAccounts.mockResolvedValue(accounts);
    const retryButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Reintentar")!;
    await act(async () => {
      retryButton.props.onPress();
    });

    expect(mockedListAccounts).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it("tocar una cuenta editable navega a CreateAccount con sus datos", async () => {
    const tree = await renderScreen();

    const label = tree.root.findAllByType(Text).find((t) => t.props.children === "Nequi")!;
    const row = findAncestorTouchable(label);
    act(() => {
      row.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith(
      "CreateAccount",
      expect.objectContaining({ account: expect.objectContaining({ id: "acc-1", name: "Nequi" }) })
    );
    act(() => tree.unmount());
  });
});
