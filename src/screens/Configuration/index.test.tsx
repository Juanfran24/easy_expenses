// S-02.3: "Eliminar cuenta" no tenía `onPress` (botón muerto, plan §6.5 /
// §8.10 del anexo). Como mínimo debe dar un aviso honesto de que la función
// llega más adelante, en vez de no hacer nada al tocarla.
// S-02.4 + U-02.3: la tarjeta de categorías navega a la gestión completa
// (listar/editar/archivar, no solo crear); la moneda deshabilitada explica
// por qué (anexo §8.8: "valor de solo lectura con explicación"); se agrega
// una acción real de "Cerrar sesión" dentro de Configuración.
// S-04.3: se agrega el selector de espacio (mínimo, sin bottom sheet — esa
// es U-04.4) y la moneda deja de ser un `useState` local: ahora refleja
// `activeSpace.baseCurrency` (ADR-0005), leído vía useUserSpaces/React
// Query. La pantalla pasa a necesitar un QueryClientProvider de prueba.

import React from "react";
import { Alert, Linking, Text, TouchableOpacity } from "react-native";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import AppSelect from "@/src/components/Inputs/AppSelect";
import { useStore } from "@/src/store";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import { Space } from "@/src/models/Space";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import Configuration from "./index";

const findAncestorTouchable = (node: ReactTestInstance): ReactTestInstance => {
  let current: ReactTestInstance | null = node;
  while (current && current.type !== TouchableOpacity) {
    current = current.parent;
  }
  if (!current) throw new Error("No se encontró un TouchableOpacity ancestro");
  return current;
};

const mockNavigate = jest.fn();
const mockHandleLogout = jest.fn();

jest.mock("@/src/database", () => ({ auth: {} }));
jest.mock("firebase/auth", () => ({ updateProfile: jest.fn() }));
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => ({ navigate: mockNavigate }),
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    user: { uid: "u1", displayName: "Juan", email: "juan@a.com" },
    handleLogout: mockHandleLogout,
  }),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: jest.fn(),
}));

const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedUseNotificationPermission = useNotificationPermission as jest.Mock;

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

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockNavigate.mockReset();
  mockHandleLogout.mockReset();
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockedUseNotificationPermission.mockReset().mockReturnValue({
    data: { status: "granted", canAskAgain: false },
    requestPermission: { mutate: jest.fn() },
  });
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<Configuration />, queryClient));
  });
  return tree;
};

describe("Configuration", () => {
  it("muestra un aviso honesto al tocar 'Eliminar cuenta' en vez de no hacer nada", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const tree = await renderScreen();

    const deleteButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Eliminar cuenta")!;

    expect(deleteButton.props.onPress).toBeDefined();

    act(() => {
      deleteButton.props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe("Eliminar cuenta");

    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("navega a la gestión de categorías, no directo a crear una", async () => {
    const tree = await renderScreen();

    const label = tree.root
      .findAllByType(Text)
      .find((t) => t.props.children === "Gestionar categorías")!;
    const card = findAncestorTouchable(label);
    act(() => {
      card.props.onPressIn();
    });

    expect(mockNavigate).toHaveBeenCalledWith("CategoryManagement");
    act(() => tree.unmount());
  });

  it("navega a la gestión de cuentas (S-04.4)", async () => {
    const tree = await renderScreen();

    const label = tree.root
      .findAllByType(Text)
      .find((t) => t.props.children === "Gestionar cuentas")!;
    const card = findAncestorTouchable(label);
    act(() => {
      card.props.onPressIn();
    });

    expect(mockNavigate).toHaveBeenCalledWith("Accounts");
    act(() => tree.unmount());
  });

  it("la moneda deshabilitada refleja la moneda base del espacio activo, con explicación", async () => {
    const tree = await renderScreen();

    const currencySelect = tree.root
      .findAllByType(AppSelect)
      .find((s) => s.props.label === "Moneda predeterminada")!;

    expect(currencySelect.props.disabled).toBe(true);
    expect(currencySelect.props.helperText).toBeTruthy();
    await act(async () => {
      await Promise.resolve();
    });
    expect(currencySelect.props.value).toBe("COP");
    act(() => tree.unmount());
  });

  it("muestra el espacio activo y permite cambiarlo (selector mínimo, sin bottom sheet — eso es U-04.4)", async () => {
    const tree = await renderScreen();
    await act(async () => {
      await Promise.resolve();
    });

    const spaceSelect = tree.root
      .findAllByType(AppSelect)
      .find((s) => s.props.label === "Espacio activo")!;

    expect(spaceSelect.props.value).toBe("space-1");
    expect(spaceSelect.props.items).toEqual([
      { label: "Personal · Personal", value: "space-1" },
    ]);

    act(() => {
      spaceSelect.props.onValueChange("space-1");
    });

    expect(useStore.getState().activeSpaceId).toBe("space-1");
    act(() => tree.unmount());
  });

  it("cerrar sesión pide confirmación y solo entonces llama a handleLogout", async () => {
    let confirmHandler: (() => void) | undefined;
    jest.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    const tree = await renderScreen();

    const logoutButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Cerrar sesión")!;

    act(() => {
      logoutButton.props.onPress();
    });
    expect(mockHandleLogout).not.toHaveBeenCalled();

    act(() => {
      confirmHandler?.();
    });
    expect(mockHandleLogout).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it.each([
    ["granted", "Activadas"],
    ["denied", "Desactivadas"],
    ["undetermined", "No solicitadas todavía"],
  ] as const)("muestra el estado de notificaciones %s", async (status, expectedText) => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status, canAskAgain: status === "undetermined" },
      requestPermission: { mutate: jest.fn() },
    });
    const tree = await renderScreen();

    expect(
      tree.root.findAllByType(Text).some((text) => text.props.children === expectedText)
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("con permiso denegado muestra Abrir Ajustes y ejecuta Linking.openSettings", async () => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status: "denied", canAskAgain: false },
      requestPermission: { mutate: jest.fn() },
    });
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    const tree = await renderScreen();
    const settingsButton = tree.root
      .findAllByType(AppButton)
      .find((button) => button.props.title === "Abrir Ajustes")!;

    act(() => {
      void settingsButton.props.onPress();
    });

    expect(openSettingsSpy).toHaveBeenCalledTimes(1);
    openSettingsSpy.mockRestore();
    act(() => tree.unmount());
  });
});
