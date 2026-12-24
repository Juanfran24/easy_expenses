import React from "react";
import { StyleSheet, Text } from "react-native";
import { FirebaseError } from "firebase/app";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppButton } from "@/src/components/AppButton";
import { DateTimeField } from "@/src/components/DateTimeField";
import { PeriodStepper } from "@/src/components/PeriodStepper";
import { SegmentedTabs } from "@/src/components/SegmentedTabs";
import { listTransactions } from "@/src/data/firebase/repositories/transactionsRepository";
import { color, getContrastRatio } from "@/src/shared/theme/colors";
import { formatMonth } from "@/src/utils/dateFormat";
import { saveWorkbook, shareWorkbook } from "./deliverFile";
import { ExportMovements } from "./ExportMovements";

const mockNotify = jest.fn();
jest.mock("@/src/components/SuccessNotice", () => ({ useSuccessNotice: () => mockNotify }));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({ listTransactions: jest.fn() }));
jest.mock("./deliverFile", () => ({ canSaveToDevice: true, clearSharedExports: jest.fn(), saveWorkbook: jest.fn(), shareWorkbook: jest.fn() }));

const movement = { id: "t1", type: "expense", status: "posted", amountMinor: 5_000, currency: "COP", accountId: "a", occurredAt: new Date("2026-08-10T15:00:00Z") };
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
let tree: renderer.ReactTestRenderer;
const button = (title: string) => tree.root.findAllByType(AppButton).find(({ props }) => props.title === title)!;
const press = (title: string) => act(async () => { await button(title).props.onPress(); });
const copy = () => JSON.stringify(tree.toJSON());

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-08-15T15:00:00Z") });
  jest.clearAllMocks();
  jest.mocked(listTransactions).mockResolvedValue([movement] as never);
  act(() => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <ExportMovements space={{ id: "space-1", baseCurrency: "COP", timezone: "America/Bogota" }} accounts={[]} categories={[]} />
      </SafeAreaProvider>,
    );
  });
  act(() => tree.root.find(({ props }) => props.accessibilityLabel === "Exportar movimientos" && !!props.onPress).props.onPress());
});
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); });

it("guarda el mes actual leyendo todo el historial del servidor, y avisa", async () => {
  jest.mocked(saveWorkbook).mockResolvedValue(true);
  expect(tree.root.findByType(PeriodStepper).props.onNext).toBeUndefined();
  await press("Guardar en el teléfono");
  expect(listTransactions).toHaveBeenCalledWith("space-1", undefined, "server");
  expect(saveWorkbook).toHaveBeenCalledWith(expect.any(Uint8Array), "platario-2026-08.xlsx");
  expect(mockNotify).toHaveBeenCalledWith("Archivo guardado");
  expect(tree.root.findAllByType(SegmentedTabs)).toHaveLength(0);
});

it("si se cancela «Guardar como», el panel sigue abierto y no dice que guardó", async () => {
  jest.mocked(saveWorkbook).mockResolvedValue(false);
  await press("Guardar en el teléfono");
  expect(mockNotify).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(SegmentedTabs)).toHaveLength(1);
});

it("comparte un rango propio y no deja exportarlo al revés", async () => {
  act(() => tree.root.findByType(SegmentedTabs).props.onChange("range"));
  const field = (label: string) => tree.root.findAllByType(DateTimeField).find(({ props }) => props.label === label)!;
  act(() => field("Desde").props.onChange(new Date("2026-09-01T15:00:00Z")));
  expect(button("Compartir").props.disabled).toBe(true);
  expect(copy()).toContain("«Desde» debe ser anterior a «Hasta».");
  const warning = tree.root.findAllByType(Text).find(({ props }) => props.children === "«Desde» debe ser anterior a «Hasta».")!;
  expect(getContrastRatio(String(StyleSheet.flatten(warning.props.style).color), color.surfaceElevated)).toBeGreaterThanOrEqual(4.5);
  act(() => field("Desde").props.onChange(new Date("2026-08-02T15:00:00Z")));
  await press("Compartir");
  expect(shareWorkbook).toHaveBeenCalledWith(expect.any(Uint8Array), "platario-2026-08-02-a-2026-08-15.xlsx");
});

it("dice si el año no tiene movimientos, sin crear el archivo", async () => {
  act(() => tree.root.findByType(SegmentedTabs).props.onChange("year"));
  act(() => tree.root.findByType(PeriodStepper).props.onPrevious());
  await press("Compartir");
  expect(copy()).toContain("No hay movimientos en este periodo.");
  expect(shareWorkbook).not.toHaveBeenCalled();
});

it("distingue la falta de conexión de un fallo al guardar", async () => {
  jest.mocked(listTransactions).mockRejectedValueOnce(new FirebaseError("unavailable", "offline"));
  await press("Compartir");
  expect(copy()).toContain("Necesitas conexión para exportar todo tu historial.");
  jest.mocked(saveWorkbook).mockRejectedValue(new Error("disk"));
  await press("Guardar en el teléfono");
  expect(copy()).toContain("No pudimos guardar el archivo.");
});

it("empieza en el mes que se estaba viendo", async () => {
  act(() => tree.unmount());
  act(() => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={metrics}>
        <ExportMovements space={{ id: "space-1", baseCurrency: "COP", timezone: "America/Bogota" }} accounts={[]} categories={[]} initialMonth="2026-06" />
      </SafeAreaProvider>,
    );
  });
  act(() => tree.root.find(({ props }) => props.accessibilityLabel === "Exportar movimientos" && !!props.onPress).props.onPress());
  expect(tree.root.findByType(PeriodStepper).props.label).toBe(formatMonth("2026-06"));
});
