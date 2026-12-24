// U-04.5: formulario de cuenta redisñado sobre TextField/AmountField/
// SelectField (U-04.3). Mismo comportamiento que S-04.4: tipo no editable
// al editar, moneda derivada del espacio activo, saldo inicial nunca
// persiste el texto formateado.

import React from "react";
import { Switch } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import renderer, { act } from "react-test-renderer";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { Account } from "@/src/models/Account";
import {
  createAccount,
  listAccounts,
  updateAccount,
} from "@/src/data/firebase/repositories/accountsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { Space } from "@/src/models/Space";
import CreateAccount from "./index";

jest.setTimeout(15000);

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

type RouteAccountParam = {
  id: string;
  name: string;
  type: Account["type"];
  color?: string;
  openingBalanceMinor: number;
  includeInTotal: boolean;
  sortOrder: number;
};
let mockRouteParams: { account?: RouteAccountParam } = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  usePreventRemove: jest.fn(),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  createAccount: jest.fn(),
  updateAccount: jest.fn(),
  listAccounts: jest.fn(),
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

const mockedCreateAccount = createAccount as jest.Mock;
const mockedUpdateAccount = updateAccount as jest.Mock;
const mockedListAccounts = listAccounts as jest.Mock;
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

const existingAccounts: Account[] = [
  {
    id: "unassigned",
    name: "Sin asignar",
    type: "cash",
    currency: "COP",
    openingBalanceMinor: 0,
    includeInTotal: true,
    sortOrder: 0,
    createdBy: "u1",
    createdAt: new Date(),
    updatedAt: new Date(),
    schemaVersion: 2,
  },
];

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockRouteParams = {};
  act(() => {
    resetStore();
  });
  seedStore({ activeSpaceId: "space-1" });
  queryClient = createTestQueryClient();
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedCreateAccount.mockReset();
  mockedUpdateAccount.mockReset();
  mockNavigation.goBack.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        {withQueryClient(<CreateAccount />, queryClient)}
      </SafeAreaProvider>
    );
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

describe("CreateAccount — creación", () => {
  it("bloquea un nombre vacío y no llama al repositorio", async () => {
    const tree = await renderScreen();
    await settle();

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Crear cuenta")!;
    await act(async () => {
      submit.props.onPress();
    });

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    expect(nameField.props.errorText).toBe("El nombre de la cuenta es obligatorio");
    expect(mockedCreateAccount).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("crea la cuenta con la moneda del espacio activo, sortOrder al final y el saldo escrito", async () => {
    mockedCreateAccount.mockResolvedValue({ id: "acc-new" });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    act(() => {
      nameField.props.onChangeText("Nequi");
    });

    const amountField = tree.root.findByType(AmountField);
    act(() => {
      amountField.props.onChangeAmount(200000);
    });

    const typeSelect = tree.root.findByType(SelectField);
    act(() => {
      typeSelect.props.onChange("wallet");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Crear cuenta")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateAccount).toHaveBeenCalledWith(
      "space-1",
      "u1",
      expect.objectContaining({
        name: "Nequi",
        type: "wallet",
        currency: "COP",
        openingBalanceMinor: 200000,
        includeInTotal: true,
        sortOrder: existingAccounts.length,
      })
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("un saldo vacío bloquea el guardado con un error de validación", async () => {
    const tree = await renderScreen();
    await settle();

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    act(() => {
      nameField.props.onChangeText("Nequi");
    });

    const amountField = tree.root.findByType(AmountField);
    act(() => {
      amountField.props.onChangeAmount(null);
    });

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Crear cuenta")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateAccount).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe("CreateAccount — edición", () => {
  const editingAccount: RouteAccountParam = {
    id: "acc-1",
    name: "Nequi",
    type: "wallet",
    color: "#37CAA0",
    openingBalanceMinor: 200000,
    includeInTotal: true,
    sortOrder: 1,
  };

  beforeEach(() => {
    mockRouteParams = { account: editingAccount };
  });

  it("precarga los valores existentes y no permite cambiar el tipo", async () => {
    const tree = await renderScreen();
    await settle();

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    expect(nameField.props.value).toBe("Nequi");
    expect(tree.root.findAllByType(SelectField)).toHaveLength(0);

    const includeSwitch = tree.root.findByType(Switch);
    expect(includeSwitch.props.value).toBe(true);
    act(() => tree.unmount());
  });

  it("guarda cambios llamando a updateAccount, no a createAccount, y no cambia sortOrder", async () => {
    mockedUpdateAccount.mockResolvedValue({ id: "acc-1" });
    jest.spyOn(AppDialog, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    act(() => {
      nameField.props.onChangeText("Nequi personal");
    });

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Guardar cambios")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedUpdateAccount).toHaveBeenCalledWith(
      "space-1",
      "acc-1",
      expect.objectContaining({ name: "Nequi personal" })
    );
    const patch = mockedUpdateAccount.mock.calls[0][2];
    expect(patch.sortOrder).toBeUndefined();
    expect(mockedCreateAccount).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
