import React from "react";
import { Keyboard, Platform, StyleSheet, View, type KeyboardEvent } from "react-native";
import renderer, { act } from "react-test-renderer";
import { KeyboardViewport } from "./index";

it("el viewport Android reserva solo la parte cubierta y la libera al cerrar el teclado", () => {
  jest.replaceProperty(Platform, "OS", "android");
  jest.useFakeTimers();
  jest.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) =>
    setTimeout(() => callback(0), 0) as unknown as number);
  jest.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => clearTimeout(id));
  const listeners = new Map<string, (event: KeyboardEvent) => void>();
  jest.spyOn(Keyboard, "metrics").mockReturnValue(undefined);
  const addListener = Keyboard.addListener.bind(Keyboard);
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    listeners.set(name, listener);
    const subscription = addListener(name, listener);
    const remove = subscription.remove.bind(subscription);
    jest.spyOn(subscription, "remove").mockImplementation(() => { listeners.delete(name); remove(); });
    return subscription;
  });
  let height = 760;
  let tree: renderer.ReactTestRenderer | undefined;
  try {
    act(() => {
      tree = renderer.create(<KeyboardViewport enabled><View /></KeyboardViewport>);
    });
    const viewport = tree!.root.findAllByType(View)[0];
    const nativeView = viewport.instance as View;
    jest.spyOn(nativeView, "measureInWindow").mockImplementation((done) => done(0, 0, 390, height));
    const padding = () => StyleSheet.flatten(viewport.props.style).paddingBottom;
    act(() => {
      listeners.get("keyboardDidShow")?.({
        endCoordinates: { screenX: 0, screenY: 500, width: 390, height: 260 },
        duration: 0, easing: "keyboard",
      });
    });
    act(() => jest.runOnlyPendingTimers());
    expect(padding()).toBe(260);

    height = 500;
    act(() => viewport.props.onLayout());
    expect(padding()).toBeUndefined();

    height = 760;
    act(() => viewport.props.onLayout());
    expect(padding()).toBe(260);
    act(() => listeners.get("keyboardDidHide")?.({} as KeyboardEvent));
    expect(padding()).toBeUndefined();
  } finally {
    act(() => tree?.unmount());
    jest.useRealTimers();
    jest.restoreAllMocks();
  }
  expect(listeners.size).toBe(0);
});
