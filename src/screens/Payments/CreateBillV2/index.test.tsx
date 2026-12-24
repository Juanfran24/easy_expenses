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
import { createBill, updateBill } from "@/src/data/firebase/repositories/billsRepository";
import {
  createBillOccurrence,
  updateBillOccurrence,
} from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import { manageHouseholdBill } from "@/src/data/firebase/repositories/householdBillsRepository";
import { reconcileBillOccurrencesOnEdit } from "@/src/features/recurrence/materializeBillOccurrences";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { reconcileBillOccurrenceNotifications } from "@/src/features/notifications/billOccurrenceNotifications";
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
  createBill: jest.fn(),
  updateBill: jest.fn(),
}));
// S-07.1: useMaterializeBillOccurrences (llamado tras guardar cuando hay
// recurrencia) importa listBillOccurrences/createBillOccurrenceWithId de
// este mismo módulo — se mockean aunque ningún caso de esta suite dependa
// de su resultado (mockedCreateBill solo resuelve `{ id }`, así que
// materializeBillOccurrences hace no-op por `recurrence`/`active`
// ausentes), mismo motivo que billPaymentsRepository abajo.
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  createBillOccurrence: jest.fn(),
  updateBillOccurrence: jest.fn(),
  listBillOccurrences: jest.fn().mockResolvedValue([]),
  createBillOccurrenceWithId: jest.fn(),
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
const mockedCreateBill = createBill as jest.Mock;
const mockedUpdateBill = updateBill as jest.Mock;
const mockedCreateBillOccurrence = createBillOccurrence as jest.Mock;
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

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  jest.restoreAllMocks();
  mockRouteParams = undefined;
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue([account]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([category]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: SPACE_ID, role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(testSpace);
  mockedCreateBill.mockReset();
  mockedUpdateBill.mockReset();
  mockedCreateBillOccurrence.mockReset();
  mockedUpdateBillOccurrence.mockReset();
  mockedReconcileBillOccurrencesOnEdit.mockReset().mockResolvedValue(undefined);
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
    expect(mockedCreateBillOccurrence).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("Error", "Sin respuesta");
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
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

    expect(alertSpy).toHaveBeenCalledWith("Revisa los datos", "El nombre del pago es obligatorio.");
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

    expect(alertSpy).toHaveBeenCalledWith("Revisa los datos", "Selecciona una categoría de gasto.");
    expect(mockedCreateBill).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("crea el Bill y su primera BillOccurrence con los datos del formulario", async () => {
    mockedCreateBill.mockResolvedValue({ id: "bill-new" });
    mockedCreateBillOccurrence.mockResolvedValue({ id: "occ-new" });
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
      expect.objectContaining({
        name: "Arriendo",
        defaultAmountMinor: 1_500_000,
        currency: "COP",
        categoryId: "cat-1",
        recurrence: null,
        reminderOffsetsDays: [],
        timezone: TZ,
      })
    );
    expect(mockedCreateBillOccurrence).toHaveBeenCalledWith(
      SPACE_ID,
      expect.objectContaining({ billId: "bill-new", amountMinor: 1_500_000 })
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("repetición semanal sin día seleccionado bloquea guardar", async () => {
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => inputByLabel(tree, "Nombre").props.onChangeText("Arriendo"));
    act(() => inputByLabel(tree, "Monto").props.onChangeText("1500000"));
    act(() => selectByLabel(tree, "Categoría de gasto").props.onChange("cat-1"));
    act(() => {
      selectByLabel(tree, "¿Se repite?").props.onChange("weekly");
    });

    await act(async () => {
      buttonByTitle(tree, "Crear pago programado").props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      "Revisa los datos",
      "Selecciona el día de la semana de la repetición."
    );
    expect(mockedCreateBill).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("guarda una recurrencia semanal completa con weekday e intervalo", async () => {
    mockedCreateBill.mockResolvedValue({ id: "bill-new" });
    mockedCreateBillOccurrence.mockResolvedValue({ id: "occ-new" });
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
        recurrence: expect.objectContaining({
          frequency: "weekly",
          interval: 1,
          weekday: 1,
          endsAt: null,
          count: null,
        }),
      })
    );
    act(() => tree.unmount());
  });

  it("los recordatorios seleccionados se envían como reminderOffsetsDays numéricos", async () => {
    mockedCreateBill.mockResolvedValue({ id: "bill-new" });
    mockedCreateBillOccurrence.mockResolvedValue({ id: "occ-new" });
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
      expect.objectContaining({ reminderOffsetsDays: [3, 7] })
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
    mockedCreateBill.mockResolvedValue(newBill);
    mockedCreateBillOccurrence.mockResolvedValue(newOccurrence);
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
      { ...newBill, reminderOffsetsDays: [3] },
      newOccurrence
    );
    act(() => tree.unmount());
  });

  it("explica el beneficio al seleccionar el primer recordatorio y solicita permiso al confirmar", async () => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status: "undetermined", canAskAgain: true },
      requestPermission: { mutate: mockRequestPermissionMutate },
    });
    const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
    const tree = await renderScreen();

    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["3"]);
    });

    expect(alertSpy).toHaveBeenCalledWith(
      "Recibe un aviso a tiempo",
      "Actívalas para que te avisemos antes de que venza este pago.",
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

  it("con permiso denegado conserva el recordatorio y permite abrir Ajustes", async () => {
    mockedUseNotificationPermission.mockReturnValue({
      data: { status: "denied", canAskAgain: false },
      requestPermission: { mutate: mockRequestPermissionMutate },
    });
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    const tree = await renderScreen();

    act(() => {
      tree.root.findByType(MultiSelectWithChips).props.onSelectionChange(["7"]);
    });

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
    mockedCreateBill.mockResolvedValue({ id: "bill-new" });
    mockedCreateBillOccurrence.mockResolvedValue({ id: "occ-new" });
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
      expect.objectContaining({ reminderOffsetsDays: [3] })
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
    expect(selectByLabel(tree, "Cuenta predeterminada (opcional)").props.value).toBe("acc-1");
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
    expect(mockedCreateBillOccurrence).not.toHaveBeenCalled();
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

    it("al cambiar el patrón, Solo futuras reconcilia con onlyFuture", async () => {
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
        "Este pago ya tiene cuotas futuras programadas. ¿La nueva repetición debe aplicar solo a partir de las próximas, o también a la que sigue?"
      );
      expect(scopeAlert?.[2]?.map((button) => button.text)).toEqual([
        "Cancelar",
        "Solo futuras",
        "También la próxima",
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

    it("al cambiar el patrón, También la próxima reconcilia con alsoNext", async () => {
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

    it("desactivar la recurrencia guarda sin mostrar el Alert de alcance", async () => {
      const alertSpy = jest.spyOn(AppDialog, "alert").mockImplementation(() => {});
      const tree = await renderScreen();
      await settle();
      act(() => {
        selectByLabel(tree, "¿Se repite?").props.onChange("");
      });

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
});
