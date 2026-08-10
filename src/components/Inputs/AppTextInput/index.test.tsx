// U-00.1 — baseline visual: cubre uno de los diez archivos con deuda del
// anexo §6.4 ("color de texto equivale al muted; icono password sin label").

import React from "react";
import { Text, TextInput } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppTextInput } from "./index";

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
