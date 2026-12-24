import React from "react";
import { StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FirebaseError } from "firebase/app";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { color, getContrastRatio } from "@/src/shared/theme/colors";
import { CategoryField } from "./CategoryField";

const mockSave = jest.fn();
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: { space: { id: "space-1" }, role: "owner" } }) }));
let mockCategories: { data?: unknown[]; error?: unknown; isPending: boolean; refetch?: jest.Mock };
jest.mock("@/src/features/categories/hooks/useSpaceCategories", () => ({ useSpaceCategories: () => mockCategories }));
jest.mock("@/src/features/categories/hooks/useSaveSpaceCategory", () => ({ useSaveSpaceCategory: () => ({ mutateAsync: mockSave }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

beforeEach(() => {
  mockCategories = { data: [], error: null, isPending: false };
  jest.useFakeTimers();
});
afterEach(() => { jest.useRealTimers(); });

const openSheet = () => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <CategoryField type="expense" value={null} onChange={jest.fn()} onCreateNew={jest.fn()} />
      </SafeAreaProvider>,
    );
  });
  const buttons = () => tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessibilityRole === "button");
  act(() => buttons()[0].props.onClick());
  const texts = () => tree.root.findAllByType(Text).map(({ props }) => props.children);
  return { tree, buttons, texts };
};

it("si el servidor no confirma la categoría, no afirma que no se agregó", async () => {
  const error = new UnconfirmedWriteError(new Promise(() => {}));
  mockSave.mockRejectedValue(error);
  const { tree, buttons, texts } = openSheet();
  await act(async () => { await buttons().find(({ props }) => props.accessibilityHint === "La agrega a tus categorías y la elige")!.props.onClick(); });
  expect(texts()).toContain(error.message);
  act(() => tree.unmount());
});

it("sin red conserva las categorías ya cargadas y deja crear", () => {
  mockCategories = { data: [], error: new FirebaseError("unavailable", "offline"), isPending: false };
  const { tree, texts } = openSheet();
  expect(texts()).toContain("Crear categoría");
  act(() => tree.unmount());
});

it("sin red y sin categorías cargadas no dice que el espacio no tiene", () => {
  const refetch = jest.fn();
  mockCategories = { data: undefined, error: new FirebaseError("unavailable", "offline"), isPending: false, refetch };
  const { tree, buttons, texts } = openSheet();
  expect(texts()).toContain("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
  expect(texts()).not.toContain("Este espacio aún no tiene categorías.");
  act(() => buttons().find(({ props }) => props.accessibilityLabel === "Reintentar")!.props.onClick());
  expect(refetch).toHaveBeenCalledTimes(1);
  act(() => tree.unmount());
});

it("el error y «Crear categoría» se leen sobre el fondo de la hoja", async () => {
  jest.useFakeTimers();
  mockSave.mockRejectedValue(new Error("offline"));
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <CategoryField type="expense" value={null} onChange={jest.fn()} onCreateNew={jest.fn()} />
      </SafeAreaProvider>,
    );
  });
  const buttons = () => tree.root.findAll(({ type, props }) => typeof type === "string" && props.accessibilityRole === "button");
  act(() => buttons()[0].props.onClick());
  await act(async () => { await buttons().find(({ props }) => props.accessibilityHint === "La agrega a tus categorías y la elige")!.props.onClick(); });

  for (const copy of ["No se pudo agregar. Revisa tu conexión e inténtalo de nuevo.", "Crear categoría"]) {
    const text = tree.root.findAllByType(Text).find(({ props }) => props.children === copy)!;
    expect(getContrastRatio(String(StyleSheet.flatten(text.props.style).color), color.surfaceElevated)).toBeGreaterThanOrEqual(4.5);
  }
  act(() => tree.unmount());
  jest.useRealTimers();
});
