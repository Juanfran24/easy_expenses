// U-04.5: pantalla de transferencia nueva (anexo §8.3). Cierre: origen y
// destino no pueden coincidir; un único `createTransaction({type:
// "transfer"})` es quien garantiza que el patrimonio total del espacio no
// cambia (no dos movimientos de ingreso/gasto separados).

import React from "react";
import { Alert } from "react-native";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { queryKeys } from "@/src/data/firebase/queries/queryKeys";
import { AppButton } from "@/src/components/AppButton";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { Account } from "@/src/models/Account";
import { Space } from "@/src/models/Space";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { createTransaction } from "@/src/data/firebase/repositories/transactionsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import Transfer from "./index";

jest.setTimeout(15000);

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

let mockRouteParams: { sourceAccountId?: string } | undefined = undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  createTransaction: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedCreateTransaction = createTransaction as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;

const personalSpace: Space = {
  id: "space-1",
  name: "Personal",
  type: "personal",
  baseCurrency: "COP",
  timezone: "America/Bogota",
  ownerId: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
};

const makeAccount = (overrides: Partial<Account> = {}): Account => ({
  id: "acc-x",
  name: "Cuenta",
  type: "cash",
  currency: "COP",
  openingBalanceMinor: 0,
  includeInTotal: true,
  sortOrder: 0,
  createdBy: "u1",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  ...overrides,
});

const accounts: Account[] = [
  makeAccount({ id: "acc-1", name: "Nequi", sortOrder: 0 }),
  makeAccount({ id: "acc-2", name: "Bancolombia", type: "checking", sortOrder: 1 }),
  makeAccount({ id: "acc-3", name: "Vieja", archivedAt: new Date("2026-01-01"), sortOrder: 2 }),
];

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockRouteParams = undefined;
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue(accounts);
  mockedCreateTransaction.mockReset();
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockNavigation.navigate.mockReset();
  mockNavigation.goBack.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<Transfer />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

describe("Transfer", () => {
  it("desactiva el envío al pasar a Lector con el formulario abierto", async () => {
    const tree = await renderScreen();
    act(() => {
      queryClient.setQueryData(queryKeys.spaces("u1"), [{ space: { ...personalSpace, type: "household" }, role: "viewer" }]);
    });
    const submit = tree.root.findAllByType(AppButton).find((button) => button.props.title === "Transferir");
    expect(submit?.props.disabled).toBe(true);
    await act(async () => { await submit?.props.onPress(); });
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
  it("precarga la cuenta de origen cuando llega por parámetro", async () => {
    mockRouteParams = { sourceAccountId: "acc-1" };
    const tree = await renderScreen();

    const sourceField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de origen")!;
    expect(sourceField.props.value).toBe("acc-1");
    act(() => tree.unmount());
  });

  it("las cuentas archivadas no aparecen como opción de origen ni destino", async () => {
    const tree = await renderScreen();

    const sourceField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de origen")!;
    expect(sourceField.props.options.map((o: { value: string }) => o.value)).not.toContain("acc-3");
    act(() => tree.unmount());
  });

  it("elegir origen quita esa cuenta de las opciones de destino", async () => {
    const tree = await renderScreen();

    const sourceField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de origen")!;
    act(() => {
      sourceField.props.onChange("acc-1");
    });

    const destinationField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de destino")!;
    expect(destinationField.props.options.map((o: { value: string }) => o.value)).not.toContain("acc-1");
    act(() => tree.unmount());
  });

  it("bloquea un monto vacío sin llamar al repositorio", async () => {
    const tree = await renderScreen();

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Transferir")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("bloquea origen y destino iguales con un aviso, sin llamar al repositorio", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockRouteParams = { sourceAccountId: "acc-1" };
    const tree = await renderScreen();

    const amountField = tree.root.findByType(AmountField);
    act(() => {
      amountField.props.onChangeAmount(10000);
    });

    // Forzamos el mismo valor en destino saltándonos el filtro de opciones
    // (la UI ya lo evita, pero la validación debe sostenerse igual).
    const destinationField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de destino")!;
    act(() => {
      destinationField.props.onChange("acc-1");
    });

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Transferir")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      "Error",
      "La cuenta de origen y la de destino deben ser distintas."
    );
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("con datos válidos crea una única transacción type=transfer y vuelve atrás", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    mockedCreateTransaction.mockResolvedValue({ id: "tx-new" });

    const tree = await renderScreen();

    const amountField = tree.root.findByType(AmountField);
    act(() => {
      amountField.props.onChangeAmount(50000);
    });

    const sourceField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de origen")!;
    act(() => {
      sourceField.props.onChange("acc-1");
    });

    const destinationField = tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Cuenta de destino")!;
    act(() => {
      destinationField.props.onChange("acc-2");
    });

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Transferir")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateTransaction).toHaveBeenCalledTimes(1);
    expect(mockedCreateTransaction).toHaveBeenCalledWith(
      "space-1",
      "u1",
      expect.objectContaining({
        type: "transfer",
        amountMinor: 50000,
        currency: "COP",
        sourceAccountId: "acc-1",
        destinationAccountId: "acc-2",
      })
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
