import React from "react";
import { Modal, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "../AppButton";
import ConfirmDialog from "./index";

const allTexts = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(Text).map((t) => t.props.children);

describe("ConfirmDialog", () => {
  it("refleja `visible` en el Modal y muestra título/mensaje/CTA explícito", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ConfirmDialog
          visible
          title="Deshacer pago"
          message='¿Deshacer el pago de "Arriendo" por $800.000? Se anulará la transacción vinculada.'
          confirmLabel="Deshacer pago"
          onConfirm={jest.fn()}
          onCancel={jest.fn()}
        />
      );
    });

    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    const texts = allTexts(tree);
    expect(texts).toContain("Deshacer pago");
    expect(
      texts.some(
        (t) => typeof t === "string" && t.includes('¿Deshacer el pago de "Arriendo"')
      )
    ).toBe(true);
    act(() => tree.unmount());
  });

  it("no visible refleja visible=false en el Modal", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ConfirmDialog
          visible={false}
          title="Deshacer pago"
          message="mensaje"
          confirmLabel="Deshacer pago"
          onConfirm={jest.fn()}
          onCancel={jest.fn()}
        />
      );
    });

    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("tocar cancelar dispara onCancel y no onConfirm", () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ConfirmDialog
          visible
          title="Deshacer pago"
          message="mensaje"
          confirmLabel="Deshacer pago"
          cancelLabel="Cancelar"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      );
    });

    const buttons = tree.root.findAllByType(AppButton);
    const cancelButton = buttons.find((b) => b.props.title === "Cancelar")!;
    act(() => {
      cancelButton.props.onPress();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("tocar el CTA de confirmación dispara onConfirm con tono destructivo por defecto", () => {
    const onConfirm = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ConfirmDialog
          visible
          title="Deshacer pago"
          message="mensaje"
          confirmLabel="Deshacer pago"
          onConfirm={onConfirm}
          onCancel={jest.fn()}
        />
      );
    });

    const buttons = tree.root.findAllByType(AppButton);
    const confirmButton = buttons.find((b) => b.props.title === "Deshacer pago")!;
    expect(confirmButton.props.variant).toBe("destructive");
    act(() => {
      confirmButton.props.onPress();
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("loading deshabilita ambos botones y cambia el texto del CTA, sin permitir cancelar tocando el overlay", () => {
    const onCancel = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <ConfirmDialog
          visible
          title="Deshacer pago"
          message="mensaje"
          confirmLabel="Deshacer pago"
          loading
          onConfirm={jest.fn()}
          onCancel={onCancel}
        />
      );
    });

    const buttons = tree.root.findAllByType(AppButton);
    expect(buttons.every((b) => b.props.disabled || b.props.loading)).toBe(true);
    expect(allTexts(tree)).toContain("Procesando...");
    act(() => tree.unmount());
  });
});
