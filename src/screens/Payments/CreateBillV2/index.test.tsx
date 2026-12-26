// S-06.4/U-06.2: crear/editar obligación. Mismo patrón que CreateAccount
// (S-04.4)/CreateTransactionV2 (S-05.5) — repositorios mockeados, no los
// hooks; store/QueryClient reales de prueba. Al editar, la pantalla recibe
// el Bill/BillOccurrence completos serializados por parámetros de
// navegación (mismo motivo que CreateTransactionV2/TransactionDetailV2,
// S-05.7): no hay lookup contra useBills()/useBillOccurrences() aquí.

import React from "react";
import { Linking, Text, TextInput } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { PlanningForm } from "@/src/components/PlanningForm";
import { TextField } from "@/src/components/TextField";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SelectField } from "@/src/components/SelectField";
import { DateTimeField } from "@/src/components/DateTimeField";
import MultiSelectWithChips from "@/src/components/MultiSelect";
import { ErrorState } from "@/src/components/ErrorState";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { Space } from "@/src/models/Space";
import { Bill, SerializedBill, serializeBill } from "@/src/models/Bill";
import { BillOccurrence, SerializedBillOccurrence, serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { createBillWithFirstOccurrence, updateBill } from "@/src/data/firebase/repositories/billsRepository";
import {
  createMissingBillOccurrences,
  listBillOccurrences,
  stopRepeatingBill,
  updateBillOccurrence,
} from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import { reconcileBillOccurrencesOnEdit } from "@/src/features/recurrence/materializeBillOccurrences";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { reconcileBillOccurrenceNotifications } from "@/src/features/notifications/billOccurrenceNotifications";
import { ArchivedBillReferenceError } from "@/src/features/bills/billInvariants";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { formatMoney } from "@/src/domain/money";
import CreateBillV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/features/notifications/hooks/useNotificationPermission", () => ({
  useNotificationPermission: jest.fn(),
}));
jest.mock("@/src/features/notifications/billOccurrenceNotifications", () => ({
  reconcileBillOccurrenceNotifications: jest.fn(),
  cancelBillOccurrenceNotifications: jest.fn().mockResolvedValue(undefined),
}));

let mockRouteParams: { bill: SerializedBill; occurrence: SerializedBillOccurrence } | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billsRepository", () => ({
  createBillWithFirstOccurrence: jest.fn(),
  updateBill: jest.fn(),
}));
// S-07.1: useMaterializeBillOccurrences (llamado tras guardar cuando hay
// recurrencia) usa listBillOccurrences/createMissingBillOccurrences de
// este mismo módulo.
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  updateBillOccurrence: jest.fn(),
  listBillOccurrences: jest.fn(),
  createMissingBillOccurrences: jest.fn(),
  stopRepeatingBill: jest.fn(),
}));
// S-06.5: usePayBillOccurrence/useUndoBillOccurrencePayment se exportan
// desde el mismo barril `@/src/features/bills` que este archivo importa
// (para useCreateBill/useUpdateBill/...); sin mockear su repositorio,
// arrastra `../../../database` (AsyncStorage nativo) igual que
// billsRepository/billOccurrencesRepository arriba, aunque esta pantalla no
// use pagar/deshacer directamente.
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  payBillOccurrence: jest.fn(),
  undoBillOccurrencePayment: jest.fn(),
}));
jest.mock("@/src/features/recurrence/materializeBillOccurrences", () => ({
  ...jest.requireActual("@/src/features/recurrence/materializeBillOccurrences"),
  reconcileBillOccurrencesOnEdit: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/householdBillsRepository", () => ({
  manageHouseholdBill: jest.fn(),
}));
jest.mock("@/src/data/firebase/householdFunctions", () => ({
  newHouseholdRequestId: jest.fn()
    .mockReturnValueOnce("first-household-request")
    .mockReturnValue("another-household-request"),
}));
jest.mock("@/src/features/bills/hooks/useHouseholdBillSync", () => ({
  syncSavedHouseholdBill: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedCreateBill = createBillWithFirstOccurrence as jest.Mock;
const mockedUpdateBill = updateBill as jest.Mock;
const mockedStopRepeatingBill = stopRepeatingBill as jest.Mock;
const mockedCreateMissing = createMissingBillOccurrences as jest.Mock;
const mockedUpdateBillOccurrence = updateBillOccurrence as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedReconcileBillOccurrencesOnEdit = reconcileBillOccurrencesOnEdit as jest.Mock;
const mockedUseNotificationPermission = useNotificationPermission as jest.Mock;
const mockedReconcileNotifications = reconcileBillOccurrenceNotifications as jest.Mock;
const mockRequestPermissionMutate = jest.fn();

const SPACE_ID = "space-1";
const TZ = "America/Bogota";

const testSpace: Space = {
  id: SPACE_ID,
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: TZ,
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const account: Account = {
  id: "acc-1",
  name: "Nequi",
  type: "wallet",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
};

const category: SpaceCategory = {
  id: "cat-1",
  name: "Vivienda",
  type: "expense",
  icon: "home",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
};

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: "bill-1",
  name: "Arriendo",
  defaultAmountMinor: 1_500_000,
  currency: "COP",
  categoryId: "cat-1",
  defaultAccountId: "acc-1",
  recurrence: null,
  reminderOffsetsDays: [],
  timezone: TZ,
  active: true,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const makeOccurrence = (overrides: Partial<BillOccurrence> = {}): BillOccurrence => ({
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 1_500_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const routeParamsFor = (bill: Bill, occurrence: BillOccurrence) => ({
  bill: serializeBill(bill),
  occurrence: serializeBillOccurrence(occurrence),
});

const created = {
  bill: makeBill({ id: "bill-new" }),
  occurrence: makeOccurrence({ id: "occ-new", billId: "bill-new" }),
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.restoreAllMocks();
  mockRouteParams = undefined;
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  // El temporizador de limpieza de una mutación (5 min) mantendría vivo el proceso de Jest.
  queryClient.setDefaultOptions({ queries: { retry: false }, mutations: { gcTime: Infinity } });
  mockedListAccounts.mockReset().mockResolvedValue([account]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: SPACE_ID, role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(testSpace);
  mockedCreateBill.mockReset();
  mockedUpdateBill.mockReset();
  mockedStopRepeatingBill.mockReset().mockResolvedValue([]);
  mockedCreateMissing.mockReset().mockResolvedValue([]);
  (listBillOccurrences as jest.Mock).mockReset().mockResolvedValue([]);
  mockedUpdateBillOccurrence.mockReset();
  mockedReconcileBillOccurrencesOnEdit.mockReset().mockResolvedValue([]);
  mockedReconcileNotifications.mockReset().mockResolvedValue(undefined);
  mockRequestPermissionMutate.mockReset();
  mockedUseNotificationPermission.mockReset().mockReturnValue({
    data: { status: "granted", canAskAgain: false },
    requestPermission: { mutate: mockRequestPermissionMutate },
  });
  mockNavigation.goBack.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(
      <SafeAreaProvider initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 24, left: 0, right: 0, bottom: 24 },
      }}>
        <CreateBillV2 />
      </SafeAreaProvider>,
      queryClient,
    ));
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const inputByLabel = (tree: ReturnType<typeof renderer.create>, label: string) =>
  label === "Monto"
    ? tree.root.findAllByType(TextInput).find((input) => input.props.accessibilityLabel?.startsWith("Monto, "))!
    : tree.root.findAllByType(TextField).find((input) => input.props.label === label)!;
const selectByLabel = (tree: ReturnType<typeof renderer.create>, label: string) =>
  tree.root.findAllByType(SelectField).find((i) => i.props.label === label)!;
const buttonByTitle = (tree: ReturnType<typeof renderer.create>, title: string) =>
  tree.root.findAllByType(AppButton).find((b) => b.props.title === title)!;

describe("CreateBillV2 - creación", () => {
  const fill = (tree: ReturnType<typeof renderer.create>) => act(() => {
    inputByLabel(tree, "Nombre").props.onChangeText("Arriendo");
    inputByLabel(tree, "Monto").props.onChangeText("1500000");
    selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1");
  });
  const save = async (tree: ReturnType<typeof renderer.create>) => {
    await act(async () => { await buttonByTitle(tree, "Crear pago programado").props.onPress(); });
    await settle();
  };

  it("Hogar reintenta el mismo envío tras perder la respuesta sin escribir desde el cliente", async () => {
    mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
    const call = jest.mocked(manageHouseholdBill);
    call.mockRejectedValueOnce(new Error("Sin respuesta"))
      .mockResolvedValueOnce({ billId: "created", occurrenceId: "first" });
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();
    act(() => {
      inputByLabel(tree, "Nombre").props.onChangeText("Internet");
      inputByLabel(tree, "Monto").props.onChangeText("85000");
      selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1");
    });
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await act(async () => { await buttonByTitle(tree, "Crear pago programado").props.onPress(); });
      await settle();
    }
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[0][0]).toEqual(expect.objectContaining({
      action: "create", spaceId: SPACE_ID, requestId: "first-household-request",
      bill: expect.objectContaining({ name: "Internet", defaultAmountMinor: 85000 }),
    }));
    expect(call.mock.calls[1]).toEqual(call.mock.calls[0]);
    expect(mockedCreateBill).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("No se guardó el pago", "Revisa tu conexión e inténtalo de nuevo. Tus datos siguen aquí.");
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
  it.each([
    ["already-exists", "Ya existe una cuota para el ciclo elegido.", "Ya hay un pago de esta repetición en esa fecha. Elige otra."],
    ["failed-precondition", "Los ciclos de esta obligación necesitan revisión.", "Algo cambió mientras tanto. Vuelve a Pagos, actualiza la lista e inténtalo de nuevo."],
    ["permission-denied", "No puedes gestionar los pagos de este Hogar.", "Ya no puedes cambiar los pagos de este espacio."],
    ["invalid-argument", "La cuenta Nequi está archivada. Edita el pago y elige otra.", "La cuenta Nequi está archivada. Edita el pago y elige otra."],
  ])("en un espacio compartido explica el fallo %s sin mensajes internos", async (code, message, shown) => {
    mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
    jest.mocked(manageHouseholdBill).mockRejectedValueOnce(Object.assign(new Error(message), { code: `functions/${code}` }));
    jest.spyOn(console, "error").mockImplementation(() => {});
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();
    act(() => {
      inputByLabel(tree, "Nombre").props.onChangeText("Internet");
      inputByLabel(tree, "Monto").props.onChangeText("85000");
      selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1");
    });
    await act(async () => { await buttonByTitle(tree, "Crear pago programado").props.onPress(); });
    await settle();
    expect(alert.mock.calls).toEqual([["No se guardó el pago", shown]]);
    act(() => tree.unmount());
  });

  describe("en un espacio compartido, sin respuesta del servidor", () => {
    const call = jest.mocked(manageHouseholdBill);
    let alert: jest.SpyInstance;
    beforeEach(() => {
      mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
      call.mockReset();
      jest.spyOn(console, "error").mockImplementation(() => {});
      alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    });
    afterEach(() => jest.useRealTimers());

    it.each([
      ["crear", undefined, "Crear pago programado"],
      ["editar", routeParamsFor(makeBill(), makeOccurrence()), "Guardar cambios"],
    ])("%s dice que falta confirmar, y repetirlo envía lo mismo", async (_case, params, button) => {
      mockRouteParams = params;
      call.mockRejectedValueOnce(Object.assign(new Error("internal"), { code: "functions/internal" }))
        .mockResolvedValueOnce({ billId: "bill-1", occurrenceId: "first" });
      const tree = await renderScreen();
      await settle();
      fill(tree);
      const press = async () => {
        await act(async () => { await buttonByTitle(tree, button).props.onPress(); });
        await settle();
      };
      await press();
      expect(alert.mock.calls).toEqual([["Cambio sin confirmar", expect.stringContaining("No pudimos confirmar el cambio.")]]);
      expect(mockNavigation.goBack).not.toHaveBeenCalled();
      await press();
      expect(call.mock.calls[1]).toEqual(call.mock.calls[0]);
      expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    });

    it.each([
      ["con los mismos datos termina", "Arriendo", 1],
      ["con otros datos avisa de que ya estaba guardado", "Internet", 0],
    ])("si la creación llega tarde, repetirla no crea otro pago: %s", async (_case, name, closed) => {
      let respond!: (result: { billId: string; occurrenceId: string }) => void;
      call.mockReturnValueOnce(new Promise((resolve) => { respond = resolve; }));
      const tree = await renderScreen();
      await settle();
      fill(tree);
      jest.useFakeTimers();
      await act(async () => {
        void buttonByTitle(tree, "Crear pago programado").props.onPress();
        await jest.advanceTimersByTimeAsync(15_000);
      });
      jest.useRealTimers();
      expect(alert.mock.calls.map(([title]) => title)).toEqual(["Cambio sin confirmar"]);

      await act(async () => { respond({ billId: "bill-1", occurrenceId: "first" }); });
      await settle();
      act(() => inputByLabel(tree, "Nombre").props.onChangeText(name));
      await save(tree);

      expect(call).toHaveBeenCalledTimes(1);
      expect(mockNavigation.goBack).toHaveBeenCalledTimes(closed);
      expect(alert.mock.lastCall![0]).toBe(closed ? "Cambio sin confirmar" : "Se guardó el pago que enviaste antes");
      act(() => tree.unmount());
    });
  });

  it("mantiene el título y Atrás en su propia cabecera", async () => {
    const tree = await renderScreen();
    const form = tree.root.findByType(PlanningForm);
    expect(form.props.amount.props.appearance).toBe("hero");
    expect(form.props.title).toBe("Nuevo pago programado");
    act(() => form.props.onBack());
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });
  it("bloquea un nombre vacío y no llama al repositorio", async () => {
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledWith("Revisa los datos", "Escribe un nombre para el pago.");
    expect(mockedCreateBill).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("bloquea sin categoría seleccionada", async () => {
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledWith("Revisa los datos", "Elige una categoría.");
    expect(mockedCreateBill).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("crea el Bill y su primera BillOccurrence con los datos del formulario", async () => {
    mockedCreateBill.mockResolvedValue(created);
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(mockedCreateBill).toHaveBeenCalledWith(
      SPACE_ID,
      "u1",
      {
        bill: expect.objectContaining({
          name: "Arriendo",
          defaultAmountMinor: 1_500_000,
          currency: "COP",
          categoryId: "cat-1",
          recurrence: null,
          reminderOffsetsDays: [],
          timezone: TZ,
        }),
        dueAt: expect.any(Date),
        attempt: {},
      }
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it.each(["personal", "household"] as const)("el día de la repetición viene de «¿Cuándo vence?» y la sigue hasta que la persona elige otro (%s)", async (type) => {
    mockedGetSpace.mockResolvedValue({ ...testSpace, type });
    const tree = await renderScreen();
    await settle();
    // Mediodía en Bogotá: jueves 24 y martes 29 de diciembre.
    const due = (day: number) => act(() => tree.root.findAllByType(DateTimeField)[0].props.onChange(new Date(2026, 11, day, 12)));
    const weekday = () => selectByLabel(tree, "Día de la semana").props.value;
    const monthDay = () => inputByLabel(tree, "Día del mes").props.value;
    due(24);
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("weekly"));
    expect(weekday()).toBe("4");
    due(29);
    expect(weekday()).toBe("2");
    act(() => selectByLabel(tree, "Día de la semana").props.onChange("5"));
    due(24);
    expect(weekday()).toBe("5");

    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("monthly"));
    expect(monthDay()).toBe("24");
    due(29);
    expect(monthDay()).toBe("29");
    act(() => inputByLabel(tree, "Día del mes").props.onChangeText(""));
    due(24);
    expect(monthDay()).toBe("");
    act(() => tree.unmount());
  });

  it("guarda una recurrencia semanal completa con weekday e intervalo", async () => {
    mockedCreateBill.mockResolvedValue(created);
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("weekly"));
    act(() => selectByLabel(tree, "Día de la semana").props.onChange("1"));

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(mockedCreateBill).toHaveBeenCalledWith(
      SPACE_ID,
      "u1",
      expect.objectContaining({
        bill: expect.objectContaining({
          recurrence: expect.objectContaining({
            frequency: "weekly",
            interval: 1,
            weekday: 1,
            endsAt: null,
            count: null,
          }),
        }),
      })
    );
    act(() => tree.unmount());
  });

  it("no deja escribir un nombre ni una nota más largos de lo que se puede guardar", async () => {
    const tree = await renderScreen();
    await settle();

    expect(inputByLabel(tree, "Nombre").props.maxLength).toBeLessThanOrEqual(200);
    expect(inputByLabel(tree, "Nota (opcional)").props.maxLength).toBe(1000);
    act(() => tree.unmount());
  });

  it.each([
    ["Día del mes", ["", "0", "32", "45", "1,5", "1.5", "-3", "12 días"], "Escribe un día del 1 al 31.", "31"],
    ["Cada", ["", "0", "1,5", "2 meses", "366"], "Escribe un número entero del 1 al 365.", "2"],
    ["¿Cuántos pagos en total?", ["", "0", "2.5", "12 pagos", "99999999999999999"], "Escribe cuántos pagos serán. Por ejemplo, 12.", "12"],
  ])("«%s» solo acepta un entero válido y muestra el error bajo el campo", async (label, invalid, message, valid) => {
    mockedCreateBill.mockResolvedValue(created);
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();
    fill(tree);
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("other"));
    act(() => selectByLabel(tree, "¿Hasta cuándo?").props.onChange("count"));
    act(() => {
      inputByLabel(tree, "Día del mes").props.onChangeText("15");
      inputByLabel(tree, "¿Cuántos pagos en total?").props.onChangeText("6");
    });

    for (const text of invalid) {
      act(() => inputByLabel(tree, label).props.onChangeText(text));
      expect(inputByLabel(tree, label).props.errorText).toBeUndefined();
      await save(tree);
      expect([text, inputByLabel(tree, label).props.errorText]).toEqual([text, message]);
    }
    expect(alert).not.toHaveBeenCalled();
    expect(mockedCreateBill).not.toHaveBeenCalled();

    act(() => inputByLabel(tree, label).props.onChangeText(valid));
    await save(tree);
    expect(mockedCreateBill).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("pide cada cuánto solo con «Otra frecuencia», y volver a una normal la deja en 1", async () => {
    mockedCreateBill.mockResolvedValue(created);
    const tree = await renderScreen();
    await settle();
    fill(tree);
    const repeat = () => selectByLabel(tree, "¿Se repite?");
    expect(repeat().props.options.map(({ label }: { label: string }) => label))
      .toEqual(["No", "Cada semana", "Cada mes", "Cada año", "Otra frecuencia"]);

    act(() => repeat().props.onChange("monthly"));
    expect(inputByLabel(tree, "Cada")).toBeUndefined();
    act(() => repeat().props.onChange("other"));
    expect(repeat().props.value).toBe("other");
    act(() => inputByLabel(tree, "Cada").props.onChangeText("3"));
    act(() => selectByLabel(tree, "Período").props.onChange("weekly"));
    await save(tree);
    expect(mockedCreateBill.mock.calls[0][2].bill.recurrence).toMatchObject({ frequency: "weekly", interval: 3 });

    act(() => repeat().props.onChange("yearly"));
    await save(tree);
    expect(mockedCreateBill.mock.calls[1][2].bill.recurrence).toMatchObject({ frequency: "yearly", interval: 1 });
    act(() => tree.unmount());
  });

  it("los números de una repetición que se quitó no impiden guardar", async () => {
    mockedCreateBill.mockResolvedValue(created);
    const tree = await renderScreen();
    await settle();
    fill(tree);
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("monthly"));
    act(() => inputByLabel(tree, "Día del mes").props.onChangeText("45"));
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange(""));

    await save(tree);

    expect(mockedCreateBill.mock.calls[0][2].bill.recurrence).toBeNull();
    act(() => tree.unmount());
  });

  it("reintentar un guardado fallido usa el mismo intento, y uno sin confirmar se explica", async () => {
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockedCreateBill
      .mockRejectedValueOnce(new Error("Failed to get document because the client is offline."))
      .mockRejectedValueOnce(new UnconfirmedWriteError(new Promise(() => {})))
      .mockResolvedValue(created);
    const tree = await renderScreen();
    await settle();
    fill(tree);

    for (let attempt = 0; attempt < 3; attempt += 1) await save(tree);

    const attempts = mockedCreateBill.mock.calls.map(([, , input]) => input.attempt);
    expect(attempts).toHaveLength(3);
    expect(attempts[0]).toBeDefined();
    expect(attempts[1]).toBe(attempts[0]);
    expect(attempts[2]).toBe(attempts[0]);
    expect(alert.mock.calls).toEqual([
      ["No se guardó el pago", "Revisa tu conexión e inténtalo de nuevo. Tus datos siguen aquí."],
      ["Cambio sin confirmar", expect.stringContaining("no se duplicará")],
    ]);
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("si fallan los recordatorios y las cuotas futuras, el pago ya guardado sigue siendo un éxito", async () => {
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const recurrence = { frequency: "monthly" as const, interval: 1, dayOfMonth: 15, startsAt: new Date(), endsAt: null, count: null };
    mockedCreateBill.mockResolvedValue({ ...created, bill: { ...created.bill, recurrence } });
    mockedReconcileNotifications.mockRejectedValue(new Error("nativo"));
    mockedCreateMissing.mockRejectedValue(new Error("sin red"));
    const tree = await renderScreen();
    await settle();
    fill(tree);
    act(() => selectByLabel(tree, "¿Se repite?").props.onChange("monthly"));
    act(() => inputByLabel(tree, "Día del mes").props.onChangeText("15"));

    await save(tree);

    expect(mockedCreateMissing).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(alert).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("los recordatorios seleccionados se envían como reminderOffsetsDays numéricos", async () => {
    mockedCreateBill.mockResolvedValue(created);
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));
    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["3", "7"]);
    });

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(mockedCreateBill).toHaveBeenCalledWith(
      SPACE_ID,
      "u1",
      expect.objectContaining({ bill: expect.objectContaining({ reminderOffsetsDays: [3, 7] }) })
    );
    act(() => tree.unmount());
  });

  it("reconcilia notificaciones con el Bill y la ocurrencia recién creados", async () => {
    const dueAt = new Date("2099-08-20T17:00:00.000Z");
    const newBill = makeBill({ id: "bill-new", reminderOffsetsDays: [3] });
    const newOccurrence = makeOccurrence({
      id: "occ-new",
      billId: "bill-new",
      dueAt,
      amountMinor: 1_500_000,
    });
    mockedCreateBill.mockResolvedValue({ bill: newBill, occurrence: newOccurrence });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));
    act(() => tree.root.findByType(DateTimeField).props.onChange(dueAt));
    act(() => tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["3"]));

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(mockedReconcileNotifications).toHaveBeenCalledWith(
      SPACE_ID,
      newBill,
      newOccurrence
    );
    act(() => tree.unmount());
  });

  // Android responde "denied" también cuando nunca se ha preguntado.
  it.each(["undetermined", "denied"])("con permiso %s que aún se puede pedir, explica el beneficio al seleccionar el primer recordatorio y lo solicita al confirmar", async (status) => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status, canAskAgain: true },
      requestPermission: { mutate: mockRequestPermissionMutate },
    });
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();

    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["3"]);
    });

    expect(alertSpy).toHaveBeenCalledWith(
      "Recibe un aviso a tiempo",
      "Activa las notificaciones y te avisaremos antes de que venza este pago.",
      expect.any(Array)
    );
    const buttons = alertSpy.mock.calls[0][2];
    expect(buttons?.map((button) => button.text)).toEqual([
      "Ahora no",
      "Activar notificaciones",
    ]);

    act(() => {
      buttons?.[1].onPress?.();
    });
    expect(mockRequestPermissionMutate).toHaveBeenCalledTimes(1);
    expect(buttonByTitle(tree, "Abrir Ajustes")).toBeUndefined();
    // Quien cerró la explicación con «Ahora no» sigue viendo que el aviso no sonará y puede activarlo.
    act(() => buttonByTitle(tree, "Activar notificaciones").props.onPress());
    expect(mockRequestPermissionMutate).toHaveBeenCalledTimes(2);
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("no solicita permiso si las notificaciones ya están activadas", async () => {
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();

    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["1"]);
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockRequestPermissionMutate).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("con permiso denegado que ya no se puede pedir conserva el recordatorio y permite abrir Ajustes", async () => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status: "denied", canAskAgain: false },
      requestPermission: { mutate: mockRequestPermissionMutate },
    });
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();

    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["7"]);
    });

    expect(alertSpy).not.toHaveBeenCalled();

    expect(
      tree.root
        .findAllByType(Text)
        .some(
          (text) =>
            text.props.children ===
            "Las notificaciones están desactivadas. Actívalas en Ajustes para recibir este recordatorio."
        )
    ).toBe(true);
    const settingsButton = buttonByTitle(tree, "Abrir Ajustes");
    act(() => {
      void settingsButton.props.onPress();
    });
    expect(openSettingsSpy).toHaveBeenCalledTimes(1);
    openSettingsSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("guarda la obligación aunque el permiso de notificaciones esté denegado", async () => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status: "denied", canAskAgain: false },
      requestPermission: { mutate: mockRequestPermissionMutate },
    });
    mockedCreateBill.mockResolvedValue(created);
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));
    act(() => tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["3"]));

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(mockedCreateBill).toHaveBeenCalledWith(
      SPACE_ID,
      "u1",
      expect.objectContaining({ bill: expect.objectContaining({ reminderOffsetsDays: [3] }) })
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });
});

describe("CreateBillV2 — edición", () => {
  beforeEach(() => {
    mockRouteParams = routeParamsFor(makeBill(), makeOccurrence());
  });

  it("precarga nombre, monto, categoría y cuenta desde el Bill/BillOccurrence recibidos", async () => {
    const tree = await renderScreen();
    await settle();

    expect(inputByLabel(tree, "Nombre").props.value).toBe("Arriendo");
    expect(selectByLabel(tree, "Categoría de gasto").props.value).toBe("cat-1");
    expect(selectByLabel(tree, "Cuenta con la que pagas (opcional)").props.value).toBe("acc-1");
    act(() => tree.unmount());
  });

  it.each([
    ["2099-08-20T17:00:00.000Z", "", "Te avisaremos a las 10:00 a. m."],
    ["2020-08-20T17:00:00.000Z", "", "Avisamos a las 10:00 a. m. Para este pago ya pasó la hora de «1 día antes»."],
    ["2020-08-20T17:00:00.000Z", "monthly", "Avisamos a las 10:00 a. m. Para este pago ya pasó la hora de «1 día antes»; desde el siguiente sí te avisaremos."],
  ])("dice a qué hora avisa y si para este pago ya pasó (%s %s)", async (dueAt, frequency, hint) => {
    mockRouteParams = routeParamsFor(makeBill({ reminderOffsetsDays: [1] }), makeOccurrence({ dueAt: new Date(dueAt) }));
    const tree = await renderScreen();
    await settle();
    if (frequency) act(() => selectByLabel(tree, "¿Se repite?").props.onChange(frequency));
    expect(tree.root.findAllByType(Text).filter(({ props }) => props.children === hint)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("un pago guardado cada dos meses se abre en «Otra frecuencia»", async () => {
    const recurrence = { frequency: "monthly" as const, interval: 2, dayOfMonth: 20, startsAt: new Date("2099-01-20T17:00:00.000Z"), endsAt: null, count: null };
    mockRouteParams = routeParamsFor(makeBill({ recurrence }), makeOccurrence());
    const tree = await renderScreen();
    await settle();
    expect(selectByLabel(tree, "¿Se repite?").props.value).toBe("other");
    expect(inputByLabel(tree, "Cada").props.value).toBe("2");
    expect(selectByLabel(tree, "Período").props.value).toBe("monthly");
    act(() => tree.unmount());
  });

  it("si solo se guardó una parte, lo dice, no sale y reintentar la completa", async () => {
    const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockedUpdateBill
      .mockRejectedValueOnce(new Error("sin red"))
      .mockRejectedValueOnce(new UnconfirmedWriteError(new Promise(() => {})))
      .mockResolvedValue({ id: "bill-1" });
    mockedUpdateBillOccurrence.mockRejectedValueOnce(new Error("sin red")).mockResolvedValue({ id: "occ-1" });
    const tree = await renderScreen();
    await settle();

    for (let attempt = 0; attempt < 3; attempt += 1) await act(async () => { buttonByTitle(tree, "Guardar cambios").props.onPress(); });
    expect(alert.mock.calls.map(([title]) => title)).toEqual([
      "No se guardó el pago", "El cambio quedó a medias", "El cambio quedó a medias",
    ]);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();

    await act(async () => { buttonByTitle(tree, "Guardar cambios").props.onPress(); });
    expect(mockedUpdateBillOccurrence).toHaveBeenCalledTimes(2);
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("guarda cambios llamando a updateBill y updateBillOccurrence, nunca a create", async () => {
    mockedUpdateBill.mockResolvedValue({ id: "bill-1" });
    mockedUpdateBillOccurrence.mockResolvedValue({ id: "occ-1" });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo apto"));

    await act(async () => {
      buttonByTitle(tree, "Guardar cambios").props.onPress();
    });

    expect(mockedUpdateBill).toHaveBeenCalledWith(
      SPACE_ID,
      "bill-1",
      expect.objectContaining({ name: "Arriendo apto" })
    );
    const billPatch = mockedUpdateBill.mock.calls[0][2];
    expect(billPatch.recurrence).toBeNull();
    // El patch nunca debe incluir `status` — es lo que impide que editar
    // reabra una obligación pagada (S-06.5 es dueño de esa transición).
    expect(mockedUpdateBillOccurrence).toHaveBeenCalledWith(
      SPACE_ID,
      "occ-1",
      expect.objectContaining({ amountMinor: 1_500_000 })
    );
    expect(mockedUpdateBillOccurrence.mock.calls[0][2].status).toBeUndefined();
    expect(mockedCreateBill).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it.each([
    ["vaciarla la borra", "  ", null],
    ["cambiarla la guarda", " Contrato 2 ", "Contrato 2"],
  ])("nota en Personal: %s", async (_case, typed, saved) => {
    mockRouteParams = routeParamsFor(makeBill({ note: "Contrato 1" }), makeOccurrence());
    mockedUpdateBill.mockResolvedValue({ id: "bill-1" });
    mockedUpdateBillOccurrence.mockResolvedValue({ id: "occ-1" });
    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nota (opcional)").props.onChangeText(typed));
    await act(async () => {
      buttonByTitle(tree, "Guardar cambios").props.onPress();
    });

    expect(mockedUpdateBill.mock.calls[0][2].note).toBe(saved);
    act(() => tree.unmount());
  });

  it("al cambiar el vencimiento de una ocurrencia desbloqueada reconcilia con el dueAt actualizado", async () => {
    const updatedDueAt = new Date("2099-09-10T17:00:00.000Z");
    mockedUpdateBill.mockResolvedValue({ id: "bill-1" });
    mockedUpdateBillOccurrence.mockResolvedValue({ id: "occ-1" });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => tree.root.findByType(DateTimeField).props.onChange(updatedDueAt));
    act(() => tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["1"]));
    await act(async () => {
      buttonByTitle(tree, "Guardar cambios").props.onPress();
    });

    expect(mockedReconcileNotifications).toHaveBeenCalledWith(
      SPACE_ID,
      expect.objectContaining({ id: "bill-1", reminderOffsetsDays: [1] }),
      expect.objectContaining({ id: "occ-1", dueAt: updatedDueAt, status: "scheduled" })
    );
    act(() => tree.unmount());
  });

  it("una ocurrencia pagada bloquea el monto y no llama a updateBillOccurrence (no reabre el pago)", async () => {
    mockRouteParams = routeParamsFor(
      makeBill(),
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-15T13:00:00.000Z") })
    );
    mockedUpdateBill.mockResolvedValue({ id: "bill-1" });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    expect(inputByLabel(tree, "Monto").props.editable).toBe(false);

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo apto"));
    await act(async () => {
      buttonByTitle(tree, "Guardar cambios").props.onPress();
    });

    expect(mockedUpdateBill).toHaveBeenCalled();
    expect(mockedUpdateBillOccurrence).not.toHaveBeenCalled();
    expect(mockedReconcileNotifications).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("una ocurrencia omitida también bloquea el monto", async () => {
    mockRouteParams = routeParamsFor(makeBill(), makeOccurrence({ status: "skipped" }));
    const tree = await renderScreen();
    await settle();

    expect(inputByLabel(tree, "Monto").props.editable).toBe(false);
    act(() => tree.unmount());
  });

  describe("alcance de edición de recurrencia", () => {
    const recurringBill = makeBill({
      recurrence: {
        frequency: "monthly",
        interval: 1,
        dayOfMonth: 20,
        startsAt: new Date("2026-08-20T17:00:00.000Z"),
        endsAt: null,
        count: null,
      },
    });

    beforeEach(() => {
      mockRouteParams = routeParamsFor(recurringBill, makeOccurrence());
      mockedUpdateBill.mockResolvedValue({ id: "bill-1" });
      mockedUpdateBillOccurrence.mockResolvedValue({ id: "occ-1" });
    });

    it("al editar, cambiar la fecha no cambia el día guardado", async () => {
      const tree = await renderScreen();
      await settle();
      act(() => tree.root.findAllByType(DateTimeField)[0].props.onChange(new Date("2099-09-10T17:00:00.000Z")));
      expect(inputByLabel(tree, "Día del mes").props.value).toBe("20");
      act(() => tree.unmount());
    });

    it("sin cambio de patrón guarda sin preguntar ni reconciliar", async () => {
      const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();

      await act(async () => {
        buttonByTitle(tree, "Guardar cambios").props.onPress();
      });

      expect(
        alertSpy.mock.calls.some(([title]) => title === "¿Cómo aplicar el cambio?")
      ).toBe(false);
      expect(mockedReconcileBillOccurrencesOnEdit).not.toHaveBeenCalled();
      alertSpy.mockRestore();
      act(() => tree.unmount());
    });

    it("al cambiar el patrón, dejar el siguiente igual reconcilia con onlyFuture", async () => {
      const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => inputByLabel(tree, "Día del mes").props.onChangeText("25"));

      await act(async () => {
        buttonByTitle(tree, "Guardar cambios").props.onPress();
      });

      const scopeAlert = alertSpy.mock.calls.find(
        ([title]) => title === "¿Cómo aplicar el cambio?"
      );
      expect(scopeAlert?.[1]).toBe(
        "¿El cambio aplica también al pago siguiente?"
      );
      expect(scopeAlert?.[2]?.map((button) => button.text)).toEqual([
        "Cancelar",
        "Dejar el siguiente igual",
        "Cambiar también el siguiente",
      ]);

      await act(async () => {
        scopeAlert?.[2]?.[1].onPress?.();
        await Promise.resolve();
      });
      await settle();

      expect(mockedReconcileBillOccurrencesOnEdit).toHaveBeenCalledWith(
        SPACE_ID,
        expect.objectContaining({ id: "bill-1", timezone: TZ }),
        expect.objectContaining({
          newRecurrence: expect.objectContaining({ dayOfMonth: 25 }),
          scope: "onlyFuture",
          excludeOccurrenceId: "occ-1",
        })
      );
      alertSpy.mockRestore();
      act(() => tree.unmount());
    });

    it("al cambiar el patrón, cambiar también el siguiente reconcilia con alsoNext", async () => {
      const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => inputByLabel(tree, "Día del mes").props.onChangeText("25"));

      await act(async () => {
        buttonByTitle(tree, "Guardar cambios").props.onPress();
      });
      const scopeAlert = alertSpy.mock.calls.find(
        ([title]) => title === "¿Cómo aplicar el cambio?"
      );

      await act(async () => {
        scopeAlert?.[2]?.[2].onPress?.();
        await Promise.resolve();
      });
      await settle();

      expect(mockedReconcileBillOccurrencesOnEdit).toHaveBeenCalledWith(
        SPACE_ID,
        expect.objectContaining({ id: "bill-1", timezone: TZ }),
        expect.objectContaining({ scope: "alsoNext", excludeOccurrenceId: "occ-1" })
      );
      alertSpy.mockRestore();
      act(() => tree.unmount());
    });

    const removeRecurrence = async () => {
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => selectByLabel(tree, "¿Se repite?").props.onChange(""));
      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      const [title, message, buttons] = alert.mock.calls[0];
      return { tree, alert, title, message, buttons: buttons! };
    };

    it.each([
      [1, "Conservarlo", "onlyFuture"],
      [2, "Omitirlo también", "alsoNext"],
    ])("quitar la repetición en Personal pregunta y omite las cuotas futuras, no la editada (%i: %s)", async (index, text, scope) => {
      const { tree, title, message, buttons } = await removeRecurrence();
      expect(title).toBe("¿Cómo aplicar el cambio?");
      expect(message).toContain("Ya no se repetirá. ¿Qué hacemos con el pago siguiente?");
      expect(buttons[index].text).toBe(text);
      expect(mockedUpdateBill).not.toHaveBeenCalled();

      await act(async () => { buttons[index].onPress?.(); });
      await settle();

      expect(mockedStopRepeatingBill).toHaveBeenCalledWith(SPACE_ID, "bill-1", "keep", { occurrenceId: "occ-1", scope });
      // La repetición se quita junto con las cuotas, en una sola operación.
      expect(mockedUpdateBill.mock.calls[0][2].recurrence).toBeUndefined();
      expect(mockedUpdateBillOccurrence).toHaveBeenCalledTimes(1);
      expect(mockedReconcileBillOccurrencesOnEdit).not.toHaveBeenCalled();
      expect(mockedCreateMissing).not.toHaveBeenCalled();
      expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    });

    const past = new Date("2020-08-20T17:00:00.000Z");
    const future = new Date("2099-08-20T17:00:00.000Z");
    it.each([
      ["nada pendiente", future, [future], undefined],
      ["este pago ya venció", past, [future], `Tienes un pago de ${formatMoney(1_500_000, "COP")} que vence hoy o ya venció. Sigue pendiente.`],
      ["hay otro atrasado", future, [past], `Tienes un pago de ${formatMoney(500, "COP")} que vence hoy o ya venció. Sigue pendiente.`],
      ["hay varios atrasados", past, [past, future], `Tienes 2 pagos por ${formatMoney(1_500_500, "COP")} que vencen hoy o ya vencieron. Siguen pendientes.`],
    ])("al quitar la repetición avisa de lo que sigue pendiente: %s", async (_case, dueAt, others, notice) => {
      mockRouteParams = routeParamsFor(recurringBill, makeOccurrence({ dueAt, amountMinor: 1_500_000 }));
      queryClient.setQueryData(queryKeys.billOccurrences(SPACE_ID), [
        makeOccurrence({ dueAt: past, amountMinor: 9 }),
        makeOccurrence({ id: "paid", dueAt: past, status: "paid" }),
        makeOccurrence({ id: "other", billId: "bill-2", dueAt: past }),
        ...others.map((date, index) => makeOccurrence({ id: `sibling-${index}`, dueAt: date, amountMinor: 500 })),
      ]);
      const { tree, message } = await removeRecurrence();
      const question = "Ya no se repetirá. ¿Qué hacemos con el pago siguiente?";
      expect(message).toBe(notice ? `${question}\n\n${notice}` : question);
      act(() => tree.unmount());
    });

    it("en un espacio compartido también sigue pendiente lo que vence hoy más tarde", async () => {
      mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
      mockRouteParams = routeParamsFor(recurringBill, makeOccurrence({ dueAt: future }));
      queryClient.setQueryData(queryKeys.billOccurrences(SPACE_ID), [
        makeOccurrence({ id: "today", dueAt: new Date(Date.now() + 1_000), amountMinor: 500 }),
      ]);
      const { tree, message } = await removeRecurrence();
      expect(message).toBe(`Ya no se repetirá. ¿Qué hacemos con el pago siguiente?\n\nTienes un pago de ${formatMoney(500, "COP")} que vence hoy o ya venció. Sigue pendiente.`);
      act(() => tree.unmount());
    });

    // Doce pagos mensuales desde enero de 2099; se edita el quinto.
    const day = (date: string) => new Date(`${date}T17:00:00.000Z`);
    const twelve = { frequency: "monthly" as const, interval: 1, dayOfMonth: 20, startsAt: day("2099-01-20"), endsAt: null, count: 12 };
    const editFifth = async (type: "personal" | "household", change: (tree: ReturnType<typeof renderer.create>) => void, answers: string[] = []) => {
      mockedGetSpace.mockResolvedValue({ ...testSpace, type });
      jest.mocked(manageHouseholdBill).mockReset().mockResolvedValue({ billId: "bill-1", occurrenceId: "occ-1" });
      mockRouteParams = routeParamsFor(makeBill({ recurrence: twelve }), makeOccurrence({ dueAt: day("2099-05-20") }));
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => change(tree));
      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      for (const answer of answers) {
        await act(async () => { alert.mock.lastCall![2]!.find(({ text }) => text === answer)!.onPress?.(); });
        await settle();
      }
      expect(alert).toHaveBeenCalledTimes(answers.length);
      const command = jest.mocked(manageHouseholdBill).mock.calls[0]?.[0] as unknown as { bill: { recurrence: Record<string, string> }; reanchor: boolean };
      const saved = type === "personal" ? mockedUpdateBill.mock.calls[0][2].recurrence : command.bill.recurrence;
      act(() => tree.unmount());
      return { saved: { ...saved, startsAt: new Date(saved.startsAt) }, reanchor: command?.reanchor };
    };

    describe.each(["personal", "household"] as const)("doce pagos con cuatro hechos (%s)", (type) => {
      it("cambiar el nombre no reinicia la cuenta", async () => {
        const { saved } = await editFifth(type, (tree) => inputByLabel(tree, "Nombre").props.onChangeText("Otro"));
        expect(saved).toMatchObject({ startsAt: twelve.startsAt, count: 12 });
      });

      it("cambiar el total cuenta los ya hechos", async () => {
        const { saved } = await editFifth(type, (tree) => inputByLabel(tree, "¿Cuántos pagos en total?").props.onChangeText("6"), ["Dejar el siguiente igual"]);
        expect(saved).toMatchObject({ startsAt: twelve.startsAt, count: 6 });
      });

      it("cambiar el intervalo sigue desde este pago con los ocho que faltan", async () => {
        const { saved, reanchor } = await editFifth(type, (tree) => selectByLabel(tree, "¿Se repite?").props.onChange("other"), ["Cambiar también el siguiente"]);
        expect(saved).toMatchObject({ interval: 2, startsAt: day("2099-05-20"), count: 8 });
        expect(reanchor).toBe(type === "household" ? true : undefined);
      });
    });

    it("en un espacio compartido, volver a repetir un pago cuenta desde su fecha sin preguntar", async () => {
      mockedGetSpace.mockResolvedValue({ ...testSpace, type: "household" });
      const call = jest.mocked(manageHouseholdBill).mockReset().mockResolvedValue({ billId: "bill-1", occurrenceId: "occ-1" });
      mockRouteParams = routeParamsFor(makeBill({ recurrence: null }), makeOccurrence({ dueAt: day("2099-05-20") }));
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => selectByLabel(tree, "¿Se repite?").props.onChange("monthly"));
      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      await settle();
      expect(alert).not.toHaveBeenCalled();
      expect(call.mock.calls[0][0]).toMatchObject({
        reanchor: true, dueAt: "2099-05-20T17:00:00.000Z",
        bill: { recurrence: { frequency: "monthly", dayOfMonth: 20, startsAt: "2099-05-20T17:00:00.000Z" } },
      });
      act(() => tree.unmount());
    });

    it("en Personal, mover la fecha de un pago mensual no pregunta ni cambia la serie", async () => {
      const { saved } = await editFifth("personal", (tree) => tree.root.findAllByType(DateTimeField)[0].props.onChange(day("2099-05-25")));
      expect(saved).toMatchObject({ startsAt: twelve.startsAt, count: 12 });
      expect(mockedUpdateBillOccurrence.mock.calls[0][2].series).toEqual({ recurrence: expect.objectContaining({ startsAt: twelve.startsAt }), timezone: TZ });
    });

    it.each([
      ["Mantener las fechas", "2099-05-20"],
      ["Empezar desde esta fecha", "2099-06-01"],
    ])("en Personal, mover un pago anual pregunta desde cuándo se repite: %s", async (answer, startsAt) => {
      const yearly = { frequency: "yearly" as const, interval: 1, startsAt: day("2099-05-20"), endsAt: null, count: null };
      mockRouteParams = routeParamsFor(makeBill({ recurrence: yearly }), makeOccurrence({ dueAt: day("2099-05-20") }));
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => tree.root.findAllByType(DateTimeField)[0].props.onChange(day("2099-06-01")));
      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      expect(alert.mock.lastCall![0]).toBe("¿Desde cuándo se repite?");
      await act(async () => { alert.mock.lastCall![2]!.find(({ text }) => text === answer)!.onPress?.(); });
      await settle();
      expect(mockedUpdateBill.mock.calls[0][2].recurrence.startsAt).toEqual(day(startsAt));
      act(() => tree.unmount());
    });

    it("si la cuenta elegida está archivada lo dice, sin culpar a la conexión", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      mockedUpdateBill.mockRejectedValue(new ArchivedBillReferenceError("La cuenta Nequi"));
      const tree = await renderScreen();
      await settle();
      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      await settle();
      expect(alert.mock.calls).toEqual([["No se guardó el pago", "La cuenta Nequi está archivada. Edita el pago y elige otra."]]);
      act(() => tree.unmount());
    });

    it("si no se pueden omitir las cuotas futuras avisa y no da el cambio por guardado", async () => {
      jest.spyOn(console, "error").mockImplementation(() => {});
      mockedStopRepeatingBill.mockRejectedValue(new Error("sin red"));
      const { tree, alert, buttons } = await removeRecurrence();

      await act(async () => { buttons[1].onPress?.(); });
      await settle();

      expect(alert).toHaveBeenLastCalledWith("El cambio quedó a medias", expect.stringContaining("toca «Guardar cambios» otra vez"));
      expect(mockNavigation.goBack).not.toHaveBeenCalled();
      act(() => tree.unmount());
    });

    it("si fallan los recordatorios y las cuotas futuras, los cambios guardados siguen siendo un éxito", async () => {
      const alert = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
      mockedReconcileNotifications.mockRejectedValue(new Error("nativo"));
      mockedCreateMissing.mockRejectedValue(new Error("sin red"));
      const tree = await renderScreen();
      await settle();

      await act(async () => { await buttonByTitle(tree, "Guardar cambios").props.onPress(); });
      await settle();

      expect(consoleError).toHaveBeenCalledTimes(2);
      expect(alert).not.toHaveBeenCalled();
      expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
    });
  });
});

describe("CreateBillV2 — errores de carga", () => {
  it("muestra ErrorState con reintento si falla la carga de cuentas", async () => {
    mockedListAccounts.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it("si falla una actualización con el formulario abierto, conserva lo escrito", async () => {
    const tree = await renderScreen();
    await settle();
    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));

    mockedListAccounts.mockRejectedValue(new Error("sin red"));
    mockedListSpaceCategories.mockRejectedValue(new Error("sin red"));
    await act(async () => { await queryClient.refetchQueries(); });
    await settle();

    expect(queryClient.getQueryState(queryKeys.accounts(SPACE_ID))?.status).toBe("error");
    expect(tree.root.findAllByType(ErrorState)).toHaveLength(0);
    expect(inputByLabel(tree, "Nombre").props.value).toBe("Arriendo");
    act(() => tree.unmount());
  });
});
