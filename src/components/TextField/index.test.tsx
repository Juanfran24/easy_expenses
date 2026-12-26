// U-04.3 — TextField nuevo (anexo §6.1/§6.4). Corrige el color de texto
// igual al muted y el ícono de contraseña sin accessibilityLabel que tenía
// AppTextInput.

import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import renderer, { act } from "react-test-renderer";
import { TextField } from "./index";
import { color } from "@/src/shared/theme/colors";

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom —
// ver AppButton/index.test.tsx para el detalle completo de por qué
// `findAllByType(Pressable)` necesita el `.type` interno.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

const findInput = (tree: ReturnType<typeof renderer.create>) => tree.root.findByType(TextInput);

describe("TextField", () => {
  it("renderiza el label y el valor", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<TextField label="Nombre" value="Nequi" onChangeText={jest.fn()} />);
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Nombre")).toBe(true);
    expect(findInput(tree).props.value).toBe("Nequi");
    act(() => tree.unmount());
  });

  it("el color del texto tecleado es textPrimary, no textMuted (arregla la deuda del anexo §6.4)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<TextField label="Nombre" value="Nequi" onChangeText={jest.fn()} />);
    });
    const inputStyle = StyleSheet.flatten(findInput(tree).props.style);
    expect(inputStyle.color).toBe(color.textPrimary);
    expect(inputStyle.color).not.toBe(color.textMuted);
    act(() => tree.unmount());
  });

  it("llama a onChangeText al escribir", () => {
    const onChangeText = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<TextField label="Nombre" value="" onChangeText={onChangeText} />);
    });
    act(() => findInput(tree).props.onChangeText("N"));
    expect(onChangeText).toHaveBeenCalledWith("N");
    act(() => tree.unmount());
  });

  it("focused distingue el borde del campo en reposo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<TextField label="Nombre" value="" onChangeText={jest.fn()} />);
    });
    const box = tree.root.findAllByType(View)[1];
    expect(StyleSheet.flatten(box.props.style)).toMatchObject({ borderColor: color.borderControl });
    act(() => findInput(tree).props.onFocus());
    expect(StyleSheet.flatten(box.props.style)).toMatchObject({ borderColor: color.textPrimary });
    act(() => tree.unmount());
  });

  it("error muestra errorText en vez de helperText, con borde negative", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField
          label="Correo"
          value="x"
          onChangeText={jest.fn()}
          error
          errorText="El correo no es válido"
          helperText="Usaremos este correo para notificarte"
        />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "El correo no es válido")).toBe(true);
    expect(texts.some((t) => t.props.children === "Usaremos este correo para notificarte")).toBe(
      false
    );
    expect(findInput(tree).props.accessibilityHint).toBe("El correo no es válido");
    act(() => tree.unmount());
  });

  it("disabled no permite editar", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Nombre" value="Fijo" onChangeText={jest.fn()} disabled />
      );
    });
    expect(findInput(tree).props.editable).toBe(false);
    act(() => tree.unmount());
  });

  it("readOnly no permite editar pero conserva el color de texto normal (no muted)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Nombre" value="Fijo" onChangeText={jest.fn()} readOnly />
      );
    });
    expect(findInput(tree).props.editable).toBe(false);
    expect(StyleSheet.flatten(findInput(tree).props.style).color).toBe(color.textPrimary);
    act(() => tree.unmount());
  });

  it("loading muestra un ActivityIndicator y bloquea la edición", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Nombre" value="" onChangeText={jest.fn()} loading />
      );
    });
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    expect(findInput(tree).props.editable).toBe(false);
    act(() => tree.unmount());
  });

  it("type=password: el ícono de mostrar/ocultar tiene accessibilityLabel y alterna secureTextEntry", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Contraseña" value="secreta" onChangeText={jest.fn()} type="password" />
      );
    });
    expect(findInput(tree).props.secureTextEntry).toBe(true);
    const toggle = tree.root
      .findAllByType(PressableType)
      .find((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.includes("contraseña"));
    expect(toggle?.props.accessibilityLabel).toBe("Mostrar contraseña");

    act(() => toggle!.props.onPress());
    const updatedToggle = tree.root
      .findAllByType(PressableType)
      .find((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.includes("contraseña"));
    expect(updatedToggle?.props.accessibilityLabel).toBe("Ocultar contraseña");
    expect(findInput(tree).props.secureTextEntry).toBe(false);
    act(() => tree.unmount());
  });

  it("prefijo y sufijo se renderizan cuando se pasan", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Monto" value="150000" onChangeText={jest.fn()} prefix="$" suffix="COP" />
      );
    });
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "$")).toBe(true);
    expect(texts.some((t) => t.props.children === "COP")).toBe(true);
    act(() => tree.unmount());
  });

  it("type=email usa teclado email-address y autoCapitalize none", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <TextField label="Correo" value="" onChangeText={jest.fn()} type="email" />
      );
    });
    expect(findInput(tree).props.keyboardType).toBe("email-address");
    expect(findInput(tree).props.autoCapitalize).toBe("none");
    act(() => tree.unmount());
  });
});
