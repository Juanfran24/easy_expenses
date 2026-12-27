// S-02.3 + U-02.1 (anexo §8.1): reemplaza el copy con promesa financiera
// ("Alcanza tu objetivo financiero" / "aumentar su riqueza") por el
// propuesto en el anexo, y renombra los CTAs.

import React from "react";
import { Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import Landing from "./index";
import { DeletionStatusLink } from "../AuthShell";
import { withAuthSafeArea } from "../authTestScreen";
import { AccountDeletionEntry } from "@/src/features/account-deletion/entry";

const mockNavigate = jest.fn();
const PressableType = (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;
jest.mock("@/src/navigation/auth/useAuthNavigation", () => ({
  useAuthNavigation: () => ({ navigate: mockNavigate }),
}));

// IconApp es un .svg importado como componente; jest-expo no lo transforma
// a un componente válido (riesgo documentado en S-00.1), así que se
// sustituye por un stub mínimo solo para esta prueba.
jest.mock("../../../../assets/images/icon.svg", () => ({
  __esModule: true,
  default: () => null,
}));

beforeEach(() => {
  mockNavigate.mockReset();
});

describe("Landing", () => {
  it("no promete alcanzar objetivos financieros ni aumentar riqueza", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(withAuthSafeArea(<Landing />));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).not.toContain("Alcanza tu objetivo financiero");
    expect(
      texts.some(
        (c) => typeof c === "string" && c.includes("aumentar")
      )
    ).toBe(false);
    act(() => tree.unmount());
  });

  it("muestra la bienvenida v2 y conserva las dos entradas de autenticación", () => {
    let tree!: ReturnType<typeof renderer.create>;
    const openDeletion = jest.fn();
    act(() => {
      tree = renderer.create(withAuthSafeArea(
        <AccountDeletionEntry.Provider value={openDeletion}><Landing /></AccountDeletionEntry.Provider>,
      ));
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Tu dinero.");
    expect(texts).toContain("Tus decisiones.");

    const buttons = tree.root.findAllByType(AppButton);
    expect(buttons.map((b) => b.props.title)).toEqual([
      "Crear cuenta",
      "Iniciar sesión",
    ]);
    // La consulta de una eliminación es un enlace discreto, no una tarjeta.
    const link = tree.root.findByType(DeletionStatusLink).findByType(PressableType);
    expect(link.props.accessibilityRole).toBe("button");
    expect(link.props.accessibilityHint).toBe("Con tu comprobante, sin iniciar sesión.");

    act(() => {
      buttons[0].props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Register");

    act(() => {
      buttons[1].props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Login");

    act(() => link.props.onPress());
    expect(openDeletion).toHaveBeenCalledWith("status");

    act(() => tree.unmount());
  });
});
