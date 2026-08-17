// S-09.2+U-09.1: prueba del gate v1/v2, no de las pantallas que envuelve —
// mismo patrón que TransactionsGate.test.tsx (S-05.8a) / PaymentsGate.test.tsx
// (S-06.3). Las dos ramas se mockean como stand-ins triviales; cada una ya
// tiene su propia cobertura (index.test.tsx no existe para v1 por el
// bloqueo de gifted-charts de U-00.1; HomeV2/index.test.tsx sí).
import React from "react";
import renderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { getCutoverFlag } from "@/src/data/firebase/repositories/cutoverFlagsRepository";
import HomeGate from "./HomeGate";

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn(),
}));
// Los factories de jest.mock se hoistean por encima de las declaraciones
// `const` locales del archivo (mismo motivo documentado en
// TransactionsGate.test.tsx): `require()` dentro del propio factory evita
// referenciar una constante que todavía no existe en tiempo de hoisting.
jest.mock("./index", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockHomeV1() {
    return createElement(RNText, null, "pantalla-v1");
  }
  return MockHomeV1;
});
jest.mock("./HomeV2", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockHomeV2() {
    return createElement(RNText, null, "pantalla-v2");
  }
  return MockHomeV2;
});

const mockedGetCutoverFlag = getCutoverFlag as jest.Mock;

beforeEach(() => {
  mockedGetCutoverFlag.mockReset();
});

const renderGate = async () => {
  const client = createTestQueryClient();
  let root!: renderer.ReactTestRenderer;
  await act(async () => {
    root = renderer.create(withQueryClient(<HomeGate />, client));
  });
  return root!;
};

describe("HomeGate", () => {
  it("muestra v1 cuando no hay CutoverFlag (caso normal: usuario sin migrar)", async () => {
    mockedGetCutoverFlag.mockResolvedValue(null);

    const root = await renderGate();

    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v1");
  });

  it("muestra v1 mientras el flag existe pero schemaVersion es 1", async () => {
    mockedGetCutoverFlag.mockResolvedValue({ uid: "u1", schemaVersion: 1 });

    const root = await renderGate();

    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v1");
  });

  it("muestra v2 solo cuando el flag tiene schemaVersion 2", async () => {
    mockedGetCutoverFlag.mockResolvedValue({
      uid: "u1",
      schemaVersion: 2,
      activatedAt: new Date(),
    });

    const root = await renderGate();

    expect(root.root.findAllByType(Text)[0].props.children).toBe("pantalla-v2");
  });
});
