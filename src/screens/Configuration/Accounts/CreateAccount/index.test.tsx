// S-04.4: crear/editar cuenta. Mismo patrón que CreateCategory
// (S-02.4/S-04.2): tipo no editable al editar, repositorio mockeado, no el
// hook. `Saldo inicial` es el primer formulario real que usa
// domain/money (formatMoney/parseMoneyInput/isSafeBalanceMinor) de punta a
// punta — nunca se persiste el string formateado, solo `amountMinor`.

import React from "react";
import { Alert, Switch } from "react-native";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { Account } from "@/src/models/Account";
import {
  createAccount,
  listAccounts,
  updateAccount,
} from "@/src/data/firebase/repositories/accountsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { Space } from "@/src/models/Space";
import CreateAccount from "./index";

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
    tree = renderer.create(withQueryClient(<CreateAccount />, queryClient));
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
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Crear cuenta")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledWith("Error", "El nombre de la cuenta es obligatorio");
    expect(mockedCreateAccount).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("crea la cuenta con la moneda del espacio activo, sortOrder al final y el saldo escrito", async () => {
    mockedCreateAccount.mockResolvedValue({ id: "acc-new" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const nameInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Nombre de la cuenta")!;
    act(() => {
      nameInput.props.onChangeText("Nequi");
    });

    const amountInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Saldo inicial")!;
    act(() => {
      amountInput.props.onChangeText("200000");
    });

    const typeRadio = tree.root.findByType(AppRadio);
    act(() => {
      typeRadio.props.onValueChange("wallet");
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

  it("el campo de saldo muestra el valor formateado con domain/money, no el texto crudo", async () => {
    const tree = await renderScreen();
    await settle();

    const amountInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Saldo inicial")!;
    act(() => {
      amountInput.props.onChangeText("200000");
    });

    const updated = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Saldo inicial")!;
    expect(updated.props.value).toContain("200.000");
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

    const nameInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Nombre de la cuenta")!;
    expect(nameInput.props.value).toBe("Nequi");
    expect(tree.root.findAllByType(AppRadio)).toHaveLength(0);

    const includeSwitch = tree.root.findByType(Switch);
    expect(includeSwitch.props.value).toBe(true);
    act(() => tree.unmount());
  });

  it("guarda cambios llamando a updateAccount, no a createAccount, y no cambia sortOrder", async () => {
    mockedUpdateAccount.mockResolvedValue({ id: "acc-1" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const nameInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Nombre de la cuenta")!;
    act(() => {
      nameInput.props.onChangeText("Nequi personal");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Guardar cambios")!;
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
