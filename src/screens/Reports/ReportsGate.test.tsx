import React from "react";
import renderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { getCutoverFlag } from "@/src/data/firebase/repositories/cutoverFlagsRepository";
import {
  createTestQueryClient,
  withQueryClient,
} from "@/src/test/queryClientTestHelpers";
import ReportsGate from "./ReportsGate";

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn(),
}));
jest.mock("./index", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockReportsV1() {
    return createElement(RNText, null, "pantalla-v1");
  }
  return MockReportsV1;
});
jest.mock("./ReportsV2", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockReportsV2() {
    return createElement(RNText, null, "pantalla-v2");
  }
  return MockReportsV2;
});

const mockedGetCutoverFlag = getCutoverFlag as jest.Mock;

beforeEach(() => {
  mockedGetCutoverFlag.mockReset();
});

const renderGate = async () => {
  const client = createTestQueryClient();
  let root!: renderer.ReactTestRenderer;
  await act(async () => {
    root = renderer.create(withQueryClient(<ReportsGate />, client));
  });
  return root;
};

describe("ReportsGate", () => {
  it("muestra v1 cuando no hay CutoverFlag", async () => {
    mockedGetCutoverFlag.mockResolvedValue(null);
    const root = await renderGate();
    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v1");
    act(() => root.unmount());
  });

  it("muestra v1 mientras schemaVersion es 1", async () => {
    mockedGetCutoverFlag.mockResolvedValue({ uid: "u1", schemaVersion: 1 });
    const root = await renderGate();
    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v1");
    act(() => root.unmount());
  });

  it("muestra v2 solo cuando schemaVersion es 2", async () => {
    mockedGetCutoverFlag.mockResolvedValue({
      uid: "u1",
      schemaVersion: 2,
      activatedAt: new Date(),
    });
    const root = await renderGate();
    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v2");
    act(() => root.unmount());
  });
});
