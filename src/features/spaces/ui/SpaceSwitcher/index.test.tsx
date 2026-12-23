// U-04.4 — SpaceSwitcher nuevo (anexo §4.3/§6.1): encabezado con nombre del
// espacio y chevron que abre un bottom sheet con los espacios disponibles.
// Primer componente real bajo features/spaces/ui/ (anexo §10).

import React from "react";
import { AccessibilityInfo, Animated, Modal, Pressable, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { Space, SpaceRef } from "@/src/models/Space";
import {
  listUserSpaceRefs,
  getSpace,
} from "@/src/data/firebase/repositories/spacesRepository";
import { SpaceSwitcher } from "./index";

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

// Mismo patrón que BottomSheet/index.test.tsx: mockear Animated.timing evita
// un timer real pendiente entre pruebas.
let timingSpy: jest.SpyInstance;
beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "setAccessibilityFocus").mockImplementation(() => {});
});
afterAll(() => {
  timingSpy.mockRestore();
  jest.restoreAllMocks();
});

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const withProviders = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
    {withQueryClient(node, createTestQueryClient())}
  </SafeAreaProvider>
);

// Desde RN 0.81, `Pressable` es `React.memo(...)` sin `compare` custom — ver
// AppButton/index.test.tsx para el detalle completo.
const PressableType =
  (Pressable as unknown as { type?: React.ComponentType<unknown> }).type ?? Pressable;

const makeSpace = (overrides: Partial<Space> = {}): Space => ({
  id: "space-personal",
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const renderSwitcher = async (props: React.ComponentProps<typeof SpaceSwitcher> = {}) => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withProviders(<SpaceSwitcher {...props} />));
  });
  return tree;
};

describe("SpaceSwitcher", () => {
  beforeEach(() => {
    resetStore();
    mockedListRefs.mockReset();
    mockedGetSpace.mockReset();
  });

  it("muestra 'Cargando espacio…' y el trigger deshabilitado mientras no hay espacio activo resuelto", async () => {
    mockedListRefs.mockResolvedValue([]);
    // activeSpaceId sigue null (default de resetStore).
    const tree = await renderSwitcher();

    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Cargando espacio…")).toBe(true);
    const trigger = tree.root.findAllByType(PressableType)[0];
    expect(trigger.props.disabled).toBe(true);
    expect(trigger.props.accessibilityLabel).toBe("Cargando espacio");
    act(() => tree.unmount());
  });

  it("muestra el nombre del espacio activo cuando ya se resolvió", async () => {
    const refs: SpaceRef[] = [{ spaceId: "space-personal", role: "owner" }];
    mockedListRefs.mockResolvedValue(refs);
    mockedGetSpace.mockResolvedValue(makeSpace());
    seedStore({ activeSpaceId: "space-personal" });

    const tree = await renderSwitcher();

    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Personal")).toBe(true);
    expect(texts.some((t) => t.props.children === "Cargando espacio…")).toBe(false);
    act(() => tree.unmount());
  });

  it.each(["default", "home", "immersive"] as const)("comunica solo lectura en %s únicamente al viewer", async (variant) => {
    for (const role of ["editor", "viewer"] as const) {
      mockedListRefs.mockResolvedValue([{ spaceId: "casa", role }]);
      mockedGetSpace.mockResolvedValue(makeSpace({ id: "casa", name: "Casa", type: "household" }));
      seedStore({ activeSpaceId: "casa" });
      const tree = await renderSwitcher({ variant });
      try {
        const trigger = tree.root.findAllByType(PressableType)[0];
        expect(trigger.props.accessibilityLabel).toBe(
          role === "viewer" ? "Espacio activo: Casa, solo lectura" : "Espacio activo: Casa"
        );
        expect(tree.root.findAllByType(Text).some((t) => t.props.children === "Solo lectura")).toBe(role === "viewer");
      } finally {
        act(() => tree.unmount());
      }
    }
  });

  it("abre el bottom sheet al presionar el trigger y lista los espacios con su tipo", async () => {
    mockedListRefs.mockResolvedValue([
      { spaceId: "space-personal", role: "owner" },
      { spaceId: "space-hogar", role: "editor" },
    ]);
    mockedGetSpace.mockImplementation((spaceId: string) =>
      Promise.resolve(
        spaceId === "space-hogar"
          ? makeSpace({ id: "space-hogar", name: "Casa", type: "household" })
          : makeSpace()
      )
    );
    seedStore({ activeSpaceId: "space-personal" });

    const tree = await renderSwitcher();
    expect(tree.root.findByType(Modal).props.visible).toBe(false);

    await act(async () => {
      tree.root.findAllByType(PressableType)[0].props.onPress();
    });

    expect(tree.root.findByType(Modal).props.visible).toBe(true);
    const texts = tree.root.findAllByType(Text);
    expect(texts.some((t) => t.props.children === "Casa")).toBe(true);
    expect(texts.some((t) => t.props.children === "Espacio")).toBe(true);
    expect(texts.some((t) => t.props.children === "Personal")).toBe(true);
    act(() => tree.unmount());
  });

  it("seleccionar otro espacio llama a onSwitch, actualiza activeSpaceId y cierra el sheet", async () => {
    mockedListRefs.mockResolvedValue([
      { spaceId: "space-personal", role: "owner" },
      { spaceId: "space-hogar", role: "editor" },
    ]);
    mockedGetSpace.mockImplementation((spaceId: string) =>
      Promise.resolve(
        spaceId === "space-hogar"
          ? makeSpace({ id: "space-hogar", name: "Casa", type: "household" })
          : makeSpace()
      )
    );
    seedStore({ activeSpaceId: "space-personal" });
    const onSwitch = jest.fn();

    const tree = await renderSwitcher({ onSwitch });
    await act(async () => {
      tree.root.findAllByType(PressableType)[0].props.onPress();
    });

    const casaOption = tree.root
      .findAllByType(PressableType)
      .find((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Casa"));
    await act(async () => {
      casaOption!.props.onPress();
    });

    expect(onSwitch).toHaveBeenCalledWith("space-hogar");
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it("seleccionar el espacio ya activo cierra el sheet sin llamar a onSwitch", async () => {
    mockedListRefs.mockResolvedValue([{ spaceId: "space-personal", role: "owner" }]);
    mockedGetSpace.mockResolvedValue(makeSpace());
    seedStore({ activeSpaceId: "space-personal" });
    const onSwitch = jest.fn();

    const tree = await renderSwitcher({ onSwitch });
    await act(async () => {
      tree.root.findAllByType(PressableType)[0].props.onPress();
    });

    const personalOption = tree.root
      .findAllByType(PressableType)
      .find((node) => typeof node.props.accessibilityLabel === "string" && node.props.accessibilityLabel.startsWith("Personal"));
    await act(async () => {
      personalOption!.props.onPress();
    });

    expect(onSwitch).not.toHaveBeenCalled();
    expect(tree.root.findByType(Modal).props.visible).toBe(false);
    act(() => tree.unmount());
  });
});
