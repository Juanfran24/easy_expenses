import React from "react";
import renderer, { act } from "react-test-renderer";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { createSpaceCategory } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { seedStore } from "@/src/test/storeTestHelpers";
import { useSaveSpaceCategory } from "./useSaveSpaceCategory";

jest.mock("@/src/context/AuthContext/useAuth", () => ({ useAuth: () => ({ user: { uid: "u1" } }) }));
jest.mock("@/src/features/spaces", () => ({ useActiveSpace: () => ({ activeSpace: { role: "owner", space: { id: "s1" } } }) }));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({ createSpaceCategory: jest.fn(), updateSpaceCategory: jest.fn() }));
jest.mock("@/src/services/transactions", () => ({}));
jest.mock("@/src/services/payments", () => ({}));

it("si la categoría llega después de avisar, la lista se vuelve a pedir aunque la pantalla se haya cerrado", async () => {
  seedStore({ activeSpaceId: "s1" });
  const client = createTestQueryClient();
  const key = queryKeys.spaceCategories("s1");
  client.setQueryData(key, []);
  let arrive!: () => void;
  const late = new UnconfirmedWriteError(new Promise<void>((resolve) => { arrive = resolve; }));
  jest.mocked(createSpaceCategory).mockRejectedValue(late);

  let save!: ReturnType<typeof useSaveSpaceCategory>;
  const Harness = () => { save = useSaveSpaceCategory(); return null; };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(withQueryClient(<Harness />, client)); });
  await act(async () => {
    await expect(save.mutateAsync({ spaceId: "s1", kind: "create", input: { name: "Mercado", type: "expense", icon: "cart", color: "#37CAA0" } })).rejects.toBe(late);
  });
  act(() => tree.unmount());
  expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  await act(async () => arrive());
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  client.clear();
});
