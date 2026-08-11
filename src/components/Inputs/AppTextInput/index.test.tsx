// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("color de texto equivale al muted; icono password sin label").
// S-02.3/U-02.1 resuelve la parte del icono de contraseña sin label (anexo
// §8.1: "VoiceOver/TalkBack anuncia... la acción del icono de contraseña").

import React from "react";
import { Pressable, Text, TextInput } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppTextInput } from "./index";

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom, así
// que `findByType(Pressable)` no encuentra el fiber por referencia (mismo
// caso documentado en AppButton/index.test.tsx). Se busca por la función
// interna que `memo` envuelve.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ??
  Pressable;

describe("AppTextInput", () => {
  it("renderiza el label", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<AppTextInput label="Correo" value="" />);
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Correo")).toBe(true);
  });

  it("usa teclado numérico para type='number'", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Monto" value="" type="number" />
      );
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.keyboardType).toBe("numeric");
  });

  it("usa teclado de correo para type='email'", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Correo" value="" type="email" />
      );
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.keyboardType).toBe("email-address");
  });

  it("oculta el texto para type='password' hasta alternar visibilidad", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Contraseña" value="1234" type="password" />
      );
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.secureTextEntry).toBe(true);
  });

  it("muestra helperText cuando se provee", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Correo" value="" helperText="Campo requerido" />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Campo requerido")).toBe(true);
  });

  it("no permite editar cuando disabled es true", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Correo" value="" disabled />
      );
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.editable).toBe(false);
  });

  it("el icono de mostrar/ocultar contraseña anuncia su acción a lectores de pantalla", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Contraseña" value="1234" type="password" />
      );
    });

    const toggle = tree.root.findByType(PressableType);
    expect(toggle.props.accessibilityRole).toBe("button");
    expect(toggle.props.accessibilityLabel).toBe("Mostrar contraseña");

    act(() => {
      toggle.props.onPress();
    });

    expect(toggle.props.accessibilityLabel).toBe("Ocultar contraseña");
  });

  it("expone el label del campo como accessibilityLabel del input", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Correo electrónico" value="" />
      );
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.accessibilityLabel).toBe("Correo electrónico");
  });

  it("llama a onChangeText al escribir", () => {
    const onChangeText = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <AppTextInput label="Correo" value="" onChangeText={onChangeText} />
      );
    });
    const input = tree.root.findByType(TextInput);

    act(() => {
      input.props.onChangeText("hola@ejemplo.com");
    });

    expect(onChangeText).toHaveBeenCalledWith("hola@ejemplo.com");
  });
});
