import React from "react";
import { StyleSheet, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { color, getContrastRatio } from "@/src/shared/theme/colors";
import { CategoryField } from "./CategoryField";

const mockSave = jest.fn();
jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: { space: { id: "space-1" }, role: "owner" } }) }));
jest.mock("@/src/features/categories/hooks/useSpaceCategories", () => ({ useSpaceCategories: () => ({ data: [], isSuccess: true, isPending: false }) }));
jest.mock("@/src/features/categories/hooks/useSaveSpaceCategory", () => ({ useSaveSpaceCategory: () => ({ mutateAsync: mockSave }) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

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
