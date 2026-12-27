import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton } from "@/src/components/AppButton";
import type { Space } from "@/src/models/Space";

export type Tree = ReturnType<typeof renderer.create>;

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

export const withSafeArea = (node: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={METRICS}>{node}</SafeAreaProvider>
);

export const render = async (node: React.ReactElement) => {
  let tree!: Tree;
  await act(async () => { tree = renderer.create(withSafeArea(node)); });
  await flush();
  return tree;
};

export const flush = async () => {
  await act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
};

const textOf = (children: unknown): string =>
  Array.isArray(children) ? children.map(textOf).join("") : typeof children === "string" || typeof children === "number"
    ? String(children) : "";

export const texts = (tree: Tree) => tree.root.findAllByType(Text).map((node) => textOf(node.props.children));
export const hasText = (tree: Tree, value: string) => texts(tree).some((text) => text === value);
export const button = (tree: Tree, title: string) =>
  tree.root.findAllByType(AppButton).find((node) => node.props.title === title);
export const press = async (tree: Tree, title: string, index = 0) => {
  const target = tree.root.findAllByType(AppButton).filter((node) => node.props.title === title)[index];
  if (!target) throw new Error(`No button "${title}"`);
  await act(async () => { await target.props.onPress?.(); });
  await flush();
};

export const makeSpace = (overrides: Partial<Space> = {}): Space => ({
  id: "space-1", name: "Personal", type: "personal", baseCurrency: "COP",
  timezone: "America/Bogota", ownerId: "u1", createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"), schemaVersion: 2, ...overrides,
});
export const pressLabel = async (tree: Tree, label: string) => {
  const target = tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === "function")[0];
  if (!target) throw new Error(`No pressable "${label}"`);
  await act(async () => { await target.props.onPress(); });
  await flush();
};
