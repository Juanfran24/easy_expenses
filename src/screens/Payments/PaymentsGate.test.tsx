// S-06.3: prueba del gate v1/v2, no de las pantallas que envuelve — mismo
// patrón que TransactionsGate.test.tsx (S-05.8a). Las dos ramas se mockean
// como stand-ins triviales; cada una ya tiene su propia cobertura
// (index.test.tsx / BillsListV2/index.test.tsx).
import React from "react";
import renderer, { act } from "react-test-renderer";
import { Text } from "react-native";
import { FilterChip } from "@/src/components/FilterChip";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { getCutoverFlag } from "@/src/data/firebase/repositories/cutoverFlagsRepository";
import PaymentsGate from "./PaymentsGate";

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
  function MockPaymentsV1() {
    return createElement(RNText, null, "pantalla-v1");
  }
  return MockPaymentsV1;
});
jest.mock("./BillsListV2", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockBillsListV2() {
    return createElement(RNText, null, "obligaciones-v2");
  }
  return MockBillsListV2;
});
jest.mock("./BudgetsList", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockBudgetsList() {
    return createElement(RNText, null, "presupuestos-v2");
  }
  return MockBudgetsList;
});
jest.mock("./GoalsList", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require("react");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text: RNText } = require("react-native");
  function MockGoalsList() {
    return createElement(RNText, null, "metas-v2");
  }
  return MockGoalsList;
});

const mockedGetCutoverFlag = getCutoverFlag as jest.Mock;

beforeEach(() => {
  mockedGetCutoverFlag.mockReset();
});

const renderGate = async () => {
  const client = createTestQueryClient();
  let root!: renderer.ReactTestRenderer;
  await act(async () => {
    root = renderer.create(withQueryClient(<PaymentsGate />, client));
  });
  return root!;
};

describe("PaymentsGate", () => {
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

  it("muestra segmentos con Obligaciones seleccionado y la lista de obligaciones en v2", async () => {
    mockedGetCutoverFlag.mockResolvedValue({
      uid: "u1",
      schemaVersion: 2,
      activatedAt: new Date(),
    });

    const root = await renderGate();

    const chips = root.root.findAllByType(FilterChip);
    expect(chips.map((chip) => chip.props.label)).toEqual(["Obligaciones", "Presupuestos", "Metas"]);
    expect(chips[0].props.selected).toBe(true);
    expect(root.root.findAllByType(Text).some((node) => node.props.children === "obligaciones-v2")).toBe(true);
    expect(root.root.findAllByType(Text).some((node) => node.props.children === "presupuestos-v2")).toBe(false);
  });

  it("cambia a Metas y renderiza GoalsList", async () => {
    mockedGetCutoverFlag.mockResolvedValue({ uid: "u1", schemaVersion: 2, activatedAt: new Date() });
    const root = await renderGate();
    act(() => root.root.findAllByType(FilterChip)[2].props.onPress());
    expect(root.root.findAllByType(Text).some((node) => node.props.children === "metas-v2")).toBe(true);
    expect(root.root.findAllByType(Text).some((node) => node.props.children === "obligaciones-v2")).toBe(false);
  });

  it("cambia a Presupuestos y desmonta la lista de obligaciones", async () => {
    mockedGetCutoverFlag.mockResolvedValue({
      uid: "u1",
      schemaVersion: 2,
      activatedAt: new Date(),
    });
    const root = await renderGate();

    act(() => root.root.findAllByType(FilterChip)[1].props.onPress());

    expect(root.root.findAllByType(Text).some((node) => node.props.children === "presupuestos-v2")).toBe(true);
    expect(root.root.findAllByType(Text).some((node) => node.props.children === "obligaciones-v2")).toBe(false);
  });
});
