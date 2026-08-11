// S-02.3: "Eliminar cuenta" no tenía `onPress` (botón muerto, plan §6.5 /
// §8.10 del anexo). Como mínimo debe dar un aviso honesto de que la función
// llega más adelante, en vez de no hacer nada al tocarla.
// S-02.4 + U-02.3: la tarjeta de categorías navega a la gestión completa
// (listar/editar/archivar, no solo crear); la moneda deshabilitada explica
// por qué (anexo §8.8: "valor de solo lectura con explicación"); se agrega
// una acción real de "Cerrar sesión" dentro de Configuración.

import React from "react";
import { Alert, Text, TouchableOpacity } from "react-native";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import AppSelect from "@/src/components/Inputs/AppSelect";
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
    user: { displayName: "Juan", email: "juan@a.com" },
    handleLogout: mockHandleLogout,
  }),
}));

beforeEach(() => {
  mockNavigate.mockReset();
  mockHandleLogout.mockReset();
});

describe("Configuration", () => {
  it("muestra un aviso honesto al tocar 'Eliminar cuenta' en vez de no hacer nada", () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Configuration />);
    });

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

  it("navega a la gestión de categorías, no directo a crear una", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Configuration />);
    });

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

  it("la moneda deshabilitada explica por qué, en vez de un selector mudo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Configuration />);
    });

    const currencySelect = tree.root.findByType(AppSelect);
    expect(currencySelect.props.disabled).toBe(true);
    expect(currencySelect.props.helperText).toBeTruthy();
    act(() => tree.unmount());
  });

  it("cerrar sesión pide confirmación y solo entonces llama a handleLogout", () => {
    let confirmHandler: (() => void) | undefined;
    jest.spyOn(Alert, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Configuration />);
    });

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
});
