// S-02.3: "Eliminar cuenta" no tenía `onPress` (botón muerto, plan §6.5 /
// §8.10 del anexo). Como mínimo debe dar un aviso honesto de que la función
// llega más adelante, en vez de no hacer nada al tocarla.

import React from "react";
import { Alert } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import Configuration from "./index";

jest.mock("@/src/database", () => ({ auth: {} }));
jest.mock("firebase/auth", () => ({ updateProfile: jest.fn() }));
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => ({ navigate: jest.fn() }),
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({
    user: { displayName: "Juan", email: "juan@a.com" },
  }),
}));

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
});
