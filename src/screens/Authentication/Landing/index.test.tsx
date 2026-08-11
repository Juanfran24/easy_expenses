// S-02.3 + U-02.1 (anexo §8.1): reemplaza el copy con promesa financiera
// ("Alcanza tu objetivo financiero" / "aumentar su riqueza") por el
// propuesto en el anexo, y renombra los CTAs.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "@/src/components/AppButton";
import Landing from "./index";

const mockNavigate = jest.fn();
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
      tree = renderer.create(<Landing />);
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

  it("usa el copy del anexo §8.1 y los CTA 'Crear cuenta' / 'Iniciar sesión'", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<Landing />);
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Organiza tu dinero con claridad");
    expect(texts).toContain(
      "Registra movimientos, anticipa pagos y controla tus presupuestos desde un solo lugar."
    );

    const buttons = tree.root.findAllByType(AppButton);
    expect(buttons.map((b) => b.props.title)).toEqual([
      "Crear cuenta",
      "Iniciar sesión",
    ]);

    act(() => {
      buttons[0].props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Register");

    act(() => {
      buttons[1].props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith("Login");

    act(() => tree.unmount());
  });
});
