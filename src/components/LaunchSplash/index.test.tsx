import React from "react";
import renderer, { act } from "react-test-renderer";
import { AccessibilityInfo, ActivityIndicator, Animated, Image, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { launchBrand } from "./brand";
import { LaunchSplash } from "./index";

const onLayout = jest.fn();
const onFinished = jest.fn();
const renderSplash = (ready: boolean) => (
  <SafeAreaInsetsContext.Provider value={{ top: 32, bottom: 20, left: 0, right: 0 }}>
    <LaunchSplash ready={ready} onLayout={onLayout} onFinished={onFinished} />
  </SafeAreaInsetsContext.Provider>
);

let tree: renderer.ReactTestRenderer;
const intro = () => tree.root.findAllByType(Animated.View).find((node) => node.props.onLayout)!;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("conserva logo oficial, fondo y centro del overlay", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  await act(async () => { tree = renderer.create(renderSplash(false)); });
  expect(intro().props.accessibilityLabel).toBe("Platario, preparando tu sesión");
  expect(tree!.root.findAll((node) => node.props.children === "Platario").length).toBeGreaterThan(0);
  // Must match the native splash background, or the change between them is visible.
  expect(launchBrand.background).toBe("#161616");
  expect(StyleSheet.flatten(intro().props.style)).toMatchObject({ backgroundColor: launchBrand.background });
  expect(tree.root.findByType(Image).props).toMatchObject({
    source: launchBrand.mark,
    style: { width: 144, height: 144 },
  });
  const markBand = tree.root.findAllByType(View).find((node) => StyleSheet.flatten(node.props.style)?.top === "50%");
  expect(StyleSheet.flatten(markBand?.props.style)).toMatchObject({ marginTop: -72, alignItems: "center" });
  expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
});

it("conserva el fin de la intro ligado al layout y la disponibilidad de la sesión", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  jest.spyOn(Animated, "timing").mockImplementation(() => ({
    start: (callback) => callback?.({ finished: true }),
    stop: jest.fn(),
    reset: jest.fn(),
  }));
  await act(async () => { tree = renderer.create(renderSplash(false)); });
  act(() => intro().props.onLayout());
  expect(onLayout).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(1400));
  expect(onFinished).not.toHaveBeenCalled();
  act(() => tree.update(renderSplash(true)));
  expect(intro().props.accessibilityLabel).toBe("Platario, listo");
  expect(onFinished).toHaveBeenCalledTimes(1);
});
