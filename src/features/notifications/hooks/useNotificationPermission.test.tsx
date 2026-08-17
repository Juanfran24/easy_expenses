import React, { useEffect } from "react";
import { AppState, AppStateStatus } from "react-native";
import renderer, { act } from "react-test-renderer";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import {
  getNotificationPermissionState,
  NotificationPermissionState,
  requestNotificationPermission,
} from "../notificationPermissions";
import { useNotificationPermission } from "./useNotificationPermission";

jest.mock("../notificationPermissions", () => ({
  getNotificationPermissionState: jest.fn(),
  requestNotificationPermission: jest.fn(),
}));

const mockedGetPermission = getNotificationPermissionState as jest.Mock;
const mockedRequestPermission = requestNotificationPermission as jest.Mock;

type HookResult = ReturnType<typeof useNotificationPermission>;

let latest: HookResult | undefined;
let appStateListener: ((state: AppStateStatus) => void) | undefined;
const removeListener = jest.fn();

const Harness = () => {
  const result = useNotificationPermission();
  useEffect(() => {
    latest = result;
  });
  return null;
};

const renderHarness = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<Harness />, createTestQueryClient()));
  });
  return tree;
};

describe("useNotificationPermission", () => {
  beforeEach(() => {
    latest = undefined;
    appStateListener = undefined;
    removeListener.mockReset();
    mockedGetPermission.mockReset();
    mockedRequestPermission.mockReset();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, listener) => {
      appStateListener = listener;
      return { remove: removeListener };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("expone el estado obtenido en la consulta inicial", async () => {
    const state: NotificationPermissionState = { status: "undetermined", canAskAgain: true };
    mockedGetPermission.mockResolvedValue(state);

    const tree = await renderHarness();

    expect(latest?.data).toEqual(state);
    expect(mockedGetPermission).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it("solicita permiso y actualiza el dato cacheado con la respuesta", async () => {
    mockedGetPermission.mockResolvedValue({ status: "undetermined", canAskAgain: true });
    mockedRequestPermission.mockResolvedValue({ status: "granted", canAskAgain: false });
    const tree = await renderHarness();

    await act(async () => {
      latest?.requestPermission.mutate();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedRequestPermission).toHaveBeenCalledTimes(1);
    expect(latest?.data).toEqual({ status: "granted", canAskAgain: false });
    act(() => tree.unmount());
  });

  it("invalida y vuelve a consultar al regresar la app al estado activo", async () => {
    mockedGetPermission
      .mockResolvedValueOnce({ status: "denied", canAskAgain: false })
      .mockResolvedValueOnce({ status: "granted", canAskAgain: false });
    const tree = await renderHarness();

    await act(async () => {
      appStateListener?.("active");
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockedGetPermission).toHaveBeenCalledTimes(2);
    expect(latest?.data).toEqual({ status: "granted", canAskAgain: false });
    act(() => tree.unmount());
  });
});
