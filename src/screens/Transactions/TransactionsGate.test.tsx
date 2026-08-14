// S-05.8a: prueba del gate v1/v2, no de las pantallas que envuelve — las
// dos ramas se mockean como stand-ins triviales (ya tienen su propia
// cobertura en index.test.tsx / TransactionsListV2/index.test.tsx). Esto
// prueba únicamente que TransactionsGate elige la rama correcta según
// useDataVersion, sin arrastrar las dependencias completas de v1 y v2 a la
// vez.
import React from "react";
import renderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { getCutoverFlag } from "@/src/data/firebase/repositories/cutoverFlagsRepository";
import TransactionsGate from "./TransactionsGate";

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/cutoverFlagsRepository", () => ({
  getCutoverFlag: jest.fn(),
}));
// Los factories de jest.mock se hoistean por encima de TODO el código de
// nivel superior del archivo, incluidas las declaraciones `const` locales —
// no solo por encima de los imports. Un factory que devuelve una variable
// local (p. ej. `const mockV1Screen = ...; jest.mock(p, () => mockV1Screen)`)
// se ejecuta antes de que esa constante exista de verdad (el `import
// TransactionsGate` de arriba ya dispara `require("./index")` durante la
// fase de imports, antes de que corra el resto del archivo) — el
// componente mockeado llega `undefined` en tiempo de ejecución aunque
// TypeScript no lo detecte. `require()` dentro del propio factory sí
// funciona, porque solo se evalúa cuando Jest invoca el factory.
jest.mock("./index", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockTransactionsV1() {
    return createElement(RNText, null, "pantalla-v1");
  }
  return MockTransactionsV1;
});
jest.mock("./TransactionsListV2", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockTransactionsListV2() {
    return createElement(RNText, null, "pantalla-v2");
  }
  return MockTransactionsListV2;
});

const mockedGetCutoverFlag = getCutoverFlag as jest.Mock;

beforeEach(() => {
  mockedGetCutoverFlag.mockReset();
});

const renderGate = async () => {
  const client = createTestQueryClient();
  let root!: renderer.ReactTestRenderer;
  await act(async () => {
    root = renderer.create(withQueryClient(<TransactionsGate />, client));
  });
  return root!;
};

describe("TransactionsGate", () => {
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
