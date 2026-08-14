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
// Los factories de jest.mock no pueden referenciar variables externas, salvo
// las que empiezan con "mock" (Jest las trata como excepción explícita) —
// por eso estos dos stands-in llevan ese prefijo en vez de un require()
// inline dentro del factory.
const mockV1Screen = () => <Text>pantalla-v1</Text>;
const mockV2Screen = () => <Text>pantalla-v2</Text>;
jest.mock("./index", () => mockV1Screen);
jest.mock("./TransactionsListV2", () => mockV2Screen);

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
