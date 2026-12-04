import React, { useState } from "react";
import { AccessibilityInfo, Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "../AppButton";
import { IconButton } from "../IconButton";
import { SuccessNoticeHost, SuccessNoticeProvider, useSuccessNotice } from "./index";

function Form({ onClose }: { onClose: () => void }) {
  const show = useSuccessNotice();
  return <AppButton title="Guardar" onPress={() => { show("Cuenta actualizada"); onClose(); }} />;
}

function Screen() {
  const [open, setOpen] = useState(true);
  return (
    <SuccessNoticeProvider>
      {open ? <Form onClose={() => setOpen(false)} /> : <Text>Cuentas</Text>}
      <SuccessNoticeHost />
    </SuccessNoticeProvider>
  );
}

it.each(["automáticamente", "con el botón de cerrar"])("mantiene el aviso al salir del formulario y lo retira %s", (mode) => {
  jest.useFakeTimers();
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  let tree!: renderer.ReactTestRenderer;
  try {
    act(() => { tree = renderer.create(
      <SafeAreaInsetsContext.Provider value={{ top: 20, right: 0, bottom: 0, left: 0 }}>
        <Screen />
      </SafeAreaInsetsContext.Provider>,
    ); });
    const visible = (text: string) => tree.root.findAllByType(Text).some((node) => node.props.children === text);
    expect(visible("Cuenta actualizada")).toBe(false);
    act(() => tree.root.findByType(AppButton).props.onPress());
    expect(visible("Cuentas")).toBe(true);
    expect(visible("Cuenta actualizada")).toBe(true);
    expect(announce).toHaveBeenCalledWith("Cuenta actualizada");
    if (mode === "automáticamente") {
      act(() => jest.advanceTimersByTime(4000));
    } else {
      const close = tree.root.findAllByType(IconButton)
        .find((button) => button.props.accessibilityLabel === "Cerrar aviso");
      expect(close).toBeDefined();
      act(() => close!.props.onPress());
    }
    expect(visible("Cuenta actualizada")).toBe(true);
    act(() => jest.advanceTimersByTime(250));
    expect(visible("Cuenta actualizada")).toBe(false);
  } finally {
    act(() => tree?.unmount());
    announce.mockRestore();
    jest.useRealTimers();
  }
});
