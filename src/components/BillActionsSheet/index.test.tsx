import React from "react";
import { Animated, Modal, Platform, Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ArchivedBillReferenceError } from "@/src/data/firebase/repositories/billPaymentsRepository";
import { useHiddenAmounts } from "@/src/features/hidden-amounts/store";
import type { Bill } from "@/src/models/Bill";
import type { BillOccurrence } from "@/src/models/BillOccurrence";
import { AppDialogHost } from "../AppDialog";
import { BillActionsSheet } from "./index";

const mockSkip = jest.fn();
const mockStop = jest.fn();
jest.mock("@/src/features/bills", () => ({
  ...jest.requireActual("@/src/features/bills/billCancellation"),
  ...jest.requireActual("@/src/features/bills/billInvariants"),
  useSkipBillOccurrence: () => ({ mutateAsync: mockSkip }),
  useStopRepeatingBill: () => ({ mutateAsync: mockStop }),
}));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  ArchivedBillReferenceError: class extends Error {},
}));
// La escala de letra de Jest es 2: apilaría los botones.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true, default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock("@/src/services/transactions", () => ({ getUserTransactions: jest.fn() }));
jest.mock("@/src/services/payments", () => ({ getUserPayments: jest.fn() }));

const bill = {
  id: "gym", name: "Gimnasio", currency: "COP", timezone: "America/Bogota", active: true,
  recurrence: { frequency: "monthly", interval: 1, dayOfMonth: 5, startsAt: new Date("2026-12-05T17:00:00Z") },
} as Bill;
const pending = (id: string, day: string): BillOccurrence => ({
  id, billId: "gym", dueAt: new Date(`${day}T17:00:00Z`), amountMinor: 80_000, status: "scheduled",
  createdAt: new Date(0), updatedAt: new Date(0), schemaVersion: 2,
});
const december = pending("dec", "2026-12-05");
const january = pending("jan", "2027-01-05");

const onMarkPaid = jest.fn();
const onEdit = jest.fn();
const onClose = jest.fn();
type Props = React.ComponentProps<typeof BillActionsSheet>;
let props: Props;
let tree: renderer.ReactTestRenderer;

const ui = () => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <BillActionsSheet {...props} />
    <AppDialogHost />
  </SafeAreaProvider>
);
const mount = (changes: Partial<Props> = {}) => {
  props = { ...props, ...changes };
  act(() => { tree = renderer.create(ui()); });
};
const update = (changes: Partial<Props>) => {
  props = { ...props, ...changes };
  act(() => tree.update(ui()));
};
const sheet = () => tree.root.findByType(BillActionsSheet).findByType(Modal);
const texts = () => tree.root.findAllByType(Text).map(({ props: { children } }) => [children].flat().join(""));
// Un `Modal` cerrado no monta su contenido: lo que se encuentra es lo que se ve.
const buttons = () => tree.root.findAll(({ type, props: entry }) =>
  typeof type !== "string" && entry.accessibilityRole === "button" && typeof entry.onPress === "function" && "accessibilityState" in entry);
const labels = () => [...new Set(buttons().map((entry) => entry.props.accessibilityLabel as string))];
const find = (label: string) => buttons().find((entry) => entry.props.accessibilityLabel === label)!;
const press = (label: string) => act(async () => { find(label).props.onPress(); });
const isDisabled = (label: string) => find(label).props.accessibilityState.disabled;
const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
};

const EDIT = "Editar. Monto, fecha, cuenta o recordatorios";
const SKIP = "Omitir este pago. El siguiente será el 5 de enero de 2027";
const STOP = "Dejar de repetir. No se volverá a programar";

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-24T15:00:00Z") });
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(Animated, "timing").mockReturnValue({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as unknown as Animated.CompositeAnimation);
  [mockSkip, mockStop, onMarkPaid].forEach((mock) => mock.mockReset().mockResolvedValue(undefined));
  [onEdit, onClose].forEach((mock) => mock.mockReset());
  props = {
    bill, occurrence: december, occurrences: [december, january], accountName: "Nequi", categoryName: "Deporte",
    canWrite: true, onMarkPaid, onEdit, onClose,
  };
});
afterEach(() => {
  act(() => tree.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("resumen", () => {
  it("muestra nombre, monto, vencimiento, detalle y las acciones en orden", () => {
    mount();
    expect(texts()).toEqual(expect.arrayContaining(["Gimnasio", "$\u00a080.000", "Venció el 5 de diciembre", "Cada mes · Nequi · Deporte"]));
    expect(labels()).toEqual(["Cerrar", "Marcar pagado", EDIT, SKIP, STOP]);
  });

  it.each([
    ["2026-12-24", "Vence hoy"],
    ["2026-12-28", "Vence el 28 de diciembre"],
  ])("un pago del %s dice «%s»", (day, text) => {
    mount({ occurrence: pending("x", day) });
    expect(texts()).toContain(text);
  });

  it("un pago que no se repite no ofrece dejar de repetir", () => {
    mount({ bill: { ...bill, recurrence: null }, occurrences: [december] });
    expect(labels()).toEqual(expect.arrayContaining(["Marcar pagado", EDIT, "Omitir este pago. Saldrá de tus pendientes"]));
    expect(labels()).not.toContain(STOP);
    expect(texts()).toContain("Nequi · Deporte");
  });

  it("dice que el siguiente también venció", () => {
    mount({ occurrence: pending("nov", "2026-11-05"), occurrences: [pending("nov", "2026-11-05"), december] });
    expect(labels()).toContain("Omitir este pago. El siguiente venció el 5 de diciembre");
  });

  it("quien solo mira ve el resumen sin acciones", () => {
    mount({ canWrite: false });
    expect(texts()).toContain("Venció el 5 de diciembre");
    expect(labels().filter((label) => label !== "Cerrar")).toEqual([]);
  });
});

it("Editar cierra la hoja y abre el formulario", async () => {
  mount();
  await press(EDIT);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledTimes(1);
});

describe("Marcar pagado", () => {
  it("bloquea todo mientras guarda y cierra al terminar", async () => {
    const save = deferred();
    onMarkPaid.mockReturnValue(save.promise);
    mount();
    await press("Marcar pagado");
    expect([isDisabled("Marcar pagado"), isDisabled(EDIT), isDisabled(SKIP), isDisabled(STOP)]).toEqual([true, true, true, true]);
    act(() => sheet().props.onRequestClose());
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => save.resolve());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("avisa del fallo y vuelve a la hoja", async () => {
    onMarkPaid.mockRejectedValue(new Error("Ocurrencia no encontrada: dec"));
    mount();
    await press("Marcar pagado");
    expect(texts()).toEqual(expect.arrayContaining(["No se marcó como pagado", "Revisa tu conexión e inténtalo de nuevo."]));
    await press("Entendido");
    expect(sheet().props.visible).toBe(true);
    expect(isDisabled("Marcar pagado")).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ["la cuenta archivada", new ArchivedBillReferenceError("La cuenta Nequi está archivada."), "La cuenta Nequi está archivada."],
    ["un dato que el servidor no acepta", Object.assign(new Error("La cuenta Nequi está archivada."), { code: "functions/invalid-argument" }), "La cuenta Nequi está archivada."],
    ["un pago que cambió, sin las palabras del servidor", Object.assign(new Error("El ciclo de esta cuota cambió."), { code: "functions/failed-precondition" }), "Algo cambió mientras tanto. Actualiza la lista e inténtalo de nuevo."],
    ["un permiso retirado", Object.assign(new Error("No puedes editar este Hogar."), { code: "functions/permission-denied" }), "Ya no puedes cambiar los pagos de este espacio."],
    ["un corte de red", Object.assign(new Error("internal"), { code: "functions/internal" }), "Revisa tu conexión e inténtalo de nuevo."],
  ])("explica %s", async (_name, error, message) => {
    onMarkPaid.mockRejectedValue(error);
    mount();
    await press("Marcar pagado");
    expect(texts()).toContain(message);
    await press("Entendido");
  });
});

describe("Omitir este pago", () => {
  it("pregunta, omite y cierra", async () => {
    mount();
    await press(SKIP);
    expect(sheet().props.visible).toBe(false);
    expect(texts()).toEqual(["¿Omitir este pago?", "No contará como gasto. El siguiente de Gimnasio será el 5 de enero de 2027.", "Volver", "Omitir pago"]);
    expect(mockSkip).not.toHaveBeenCalled();
    await press("Omitir pago");
    expect(mockSkip).toHaveBeenCalledWith({ bill, occurrence: december });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("sin otro pago después, no habla del siguiente", async () => {
    mount({ occurrences: [december] });
    await press("Omitir este pago. Saldrá de tus pendientes");
    expect(texts()).toContain("No contará como gasto y saldrá de tus pendientes.");
    await press("Volver");
  });

  it("Volver regresa a la hoja sin cambiar nada", async () => {
    mount();
    await press(SKIP);
    await press("Volver");
    expect(sheet().props.visible).toBe(true);
    expect(mockSkip).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("un fallo no deja la hoja cerrada", async () => {
    mockSkip.mockRejectedValue(new Error("unavailable"));
    mount();
    await press(SKIP);
    await press("Omitir pago");
    expect(texts()).toContain("No se omitió el pago");
    await press("Entendido");
    expect(sheet().props.visible).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("no guarda si perdió el permiso mientras decidía", async () => {
    mount();
    await press(SKIP);
    update({ canWrite: false });
    await press("Omitir pago");
    expect(mockSkip).not.toHaveBeenCalled();
    expect(sheet().props.visible).toBe(true);
  });
});

describe("Dejar de repetir", () => {
  it.each([
    ["Sí, dejarlo pendiente", "keep"],
    ["No, omitirlo también", "skip"],
  ])("con un pago vencido, «%s» envía %s", async (label, due) => {
    mount();
    await press(STOP);
    expect(texts()).toEqual([
      "¿Dejar de repetir Gimnasio?",
      "No se volverá a programar. Lo que ya pagaste sigue en tu historial.\n\nTienes un pago pendiente de $\u00a080.000. ¿Todavía lo debes?",
      "Sí, dejarlo pendiente", "No, omitirlo también", "Volver",
    ]);
    await press(label);
    expect(mockStop).toHaveBeenCalledWith({ bill, due });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("con varios, incluido el de hoy, suma y habla en plural", async () => {
    const today = pending("today", "2026-12-24");
    mount({ occurrences: [december, today, january] });
    await press(STOP);
    expect(texts().join()).toContain("Tienes 2 pagos pendientes por $\u00a0160.000. ¿Todavía los debes?");
    expect(labels()).toEqual(["Sí, dejarlos pendientes", "No, omitirlos también", "Volver"]);
    await press("Volver");
    expect(sheet().props.visible).toBe(true);
    expect(mockStop).not.toHaveBeenCalled();
  });

  it("sin pagos por decidir, solo confirma", async () => {
    mount({ occurrence: january, occurrences: [january] });
    await press("Dejar de repetir. No se volverá a programar");
    expect(texts()).toContain("No se volverá a programar. Lo que ya pagaste sigue en tu historial.");
    expect(labels().sort()).toEqual(["Dejar de repetir", "Volver"]);
    await press("Dejar de repetir");
    expect(mockStop).toHaveBeenCalledWith({ bill, due: "keep" });
  });

  it("bloquea la hoja mientras guarda", async () => {
    const save = deferred();
    mockStop.mockReturnValue(save.promise);
    mount();
    await press(STOP);
    await press("Sí, dejarlo pendiente");
    expect(sheet().props.visible).toBe(true);
    expect([isDisabled("Marcar pagado"), isDisabled(SKIP)]).toEqual([true, true]);
    await act(async () => save.resolve());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it("con los montos ocultos no los escribe ni los lee en voz alta", async () => {
  act(() => useHiddenAmounts.setState({ hidden: true }));
  mount();
  const spoken = () => tree.root.findAllByType(Text).map(({ props: entry }) => entry.accessibilityLabel).filter(Boolean).join();
  expect(texts().join()).not.toContain("80.000");
  expect(spoken()).toContain("monto oculto");
  await press(STOP);
  expect(texts().join()).toContain("Tienes un pago pendiente de $\u00a0••••••.");
  expect(texts().join()).not.toContain("80.000");
  expect(spoken()).toContain("Tienes un pago pendiente de monto oculto");
  await press("Volver");
});

it("en iPhone espera a que la hoja termine de cerrarse para preguntar", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  mount();
  await press(SKIP);
  expect(texts()).not.toContain("¿Omitir este pago?");
  act(() => sheet().props.onDismiss());
  expect(texts()).toContain("¿Omitir este pago?");
  await press("Volver");
});
