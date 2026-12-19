import React from "react";
import renderer, { act } from "react-test-renderer";
import { AccessibilityInfo, Platform, UIManager } from "react-native";
import LottieView from "lottie-react-native";
import { WorkspaceHalo } from "./WorkspaceHalo.native";

jest.mock("lottie-react-native", () => ({ __esModule: true, default: () => null }));

let tree: renderer.ReactTestRenderer | undefined;
let motionChanged: (reduced: boolean) => void;
const remove = jest.fn();
const animation = () => tree?.root.findAllByType(LottieView) ?? [];

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation((event: string, listener: unknown) => {
    expect(event).toBe("reduceMotionChanged");
    motionChanged = listener as typeof motionChanged;
    return { remove } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
  });
});

afterEach(() => {
  if (tree) act(() => tree?.unmount());
  tree = undefined;
  jest.restoreAllMocks();
});

const mount = () => { tree = renderer.create(<WorkspaceHalo />); };

it("espera la preferencia con logo estático y permite activar/desactivar el halo sin remontar la escena", async () => {
  let resolveMotion!: (reduced: boolean) => void;
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise((resolve) => { resolveMotion = resolve; }));
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  act(mount);
  expect(animation()).toHaveLength(0);
  expect(native).not.toHaveBeenCalled();

  await act(async () => resolveMotion(false));
  expect(native).toHaveBeenCalledWith("LottieAnimationView");
  expect(animation()[0].props).toMatchObject({ loop: true, autoPlay: true, source: { assets: [], nm: "Workspace mint halo" } });
  act(() => motionChanged(true));
  expect(animation()).toHaveLength(0);
  act(() => motionChanged(false));
  expect(animation()).toHaveLength(1);
});

it("prioriza el cambio del sistema frente a un resultado inicial desactualizado", async () => {
  let resolveMotion!: (reduced: boolean) => void;
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise((resolve) => { resolveMotion = resolve; }));
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  act(mount);
  act(() => motionChanged(true));
  await act(async () => resolveMotion(false));
  expect(animation()).toHaveLength(0);
  expect(native).not.toHaveBeenCalled();
});

it("mantiene el logo estático cuando ya se pidió reducir movimiento", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  await act(async () => mount());
  expect(animation()).toHaveLength(0);
  expect(native).not.toHaveBeenCalled();
});

it("mantiene el logo estático si falla la consulta de accesibilidad", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockRejectedValue(new Error("unavailable"));
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  await act(async () => mount());
  expect(animation()).toHaveLength(0);
  expect(native).not.toHaveBeenCalled();
});

it.each([false, true])("no monta Lottie si la vista nativa falta o la consulta falla (throw=%s)", async (shouldThrow) => {
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockImplementation(() => {
    if (shouldThrow) throw new Error("no registry");
    return false;
  });
  await act(async () => mount());
  expect(native).toHaveBeenCalledWith("LottieAnimationView");
  expect(animation()).toHaveLength(0);
});

it("desmonta el halo si falla la composición sin volver a iniciarlo en esta espera", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  await act(async () => mount());
  act(() => animation()[0].props.onAnimationFailure("parse error"));
  expect(animation()).toHaveLength(0);
  act(() => motionChanged(true));
  act(() => motionChanged(false));
  expect(animation()).toHaveLength(0);
});

it("limpia la suscripción al salir e ignora la consulta que resuelve tarde", async () => {
  let resolveMotion!: (reduced: boolean) => void;
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise((resolve) => { resolveMotion = resolve; }));
  const native = jest.spyOn(UIManager, "hasViewManagerConfig").mockReturnValue(true);
  act(mount);
  act(() => tree?.unmount());
  tree = undefined;
  await act(async () => resolveMotion(false));
  expect(remove).toHaveBeenCalledTimes(1);
  expect(native).not.toHaveBeenCalled();
});
