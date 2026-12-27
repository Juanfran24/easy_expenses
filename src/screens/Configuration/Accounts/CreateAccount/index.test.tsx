// U-04.5: formulario de cuenta redisñado sobre TextField/AmountField/
// SelectField (U-04.3). Mismo comportamiento que S-04.4: tipo no editable
// al editar, moneda derivada del espacio activo, saldo inicial nunca
// persiste el texto formateado.

import React from "react";
import { StyleSheet, Switch } from "react-native";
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
import { getContrastRatio } from "@/src/shared/theme/colors";
import {
  createAccount,
  listAccounts,
  updateAccount,
} from "@/src/data/firebase/repositories/accountsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import { Space } from "@/src/models/Space";
import { UnconfirmedWriteError } from "@/src/data/firebase/documentAccess";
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
let mockRouteParams: { account?: RouteAccountParam; preset?: Pick<Account, "name" | "type"> } = {};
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
  it("desde la bienvenida trae nombre y tipo, editables, y deja listo el saldo", async () => {
    mockRouteParams = { preset: { name: "Nequi", type: "wallet" } };
    mockedCreateAccount.mockResolvedValue({ id: "acc-new" });
    const tree = await renderScreen();
    await settle();
    const nameField = () => tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    const typeSelect = () => tree.root.findByType(SelectField);
    const submit = () => tree.root.findAllByType(AppButton).find((b) => b.props.title === "Crear cuenta")!;

    expect(tree.root.findByType(AmountField).props).toMatchObject({ autoFocus: true, amountMinor: 0 });
    expect(nameField().props.value).toBe("Nequi");
    expect(typeSelect().props.value).toBe("wallet");
    act(() => nameField().props.onChangeText("Nequi personal"));
    act(() => typeSelect().props.onChange("savings"));
    act(() => tree.root.findByType(AmountField).props.onChangeAmount(150_000));
    await act(async () => { submit().props.onPress(); });

    expect(mockedCreateAccount).toHaveBeenCalledWith("space-1", "u1", expect.objectContaining({
      name: "Nequi personal", type: "savings", openingBalanceMinor: 150_000,
    }));
    act(() => tree.unmount());
  });

  it("sin datos puestos abre vacía y no levanta el teclado", async () => {
    const tree = await renderScreen();
    await settle();
    expect(tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!.props.value).toBe("");
    expect(tree.root.findByType(AmountField).props).toMatchObject({ autoFocus: false, label: "Saldo de hoy" });
    act(() => tree.unmount());
  });

  it("bloquea un nombre vacío y no llama al repositorio", async () => {
    const tree = await renderScreen();
    await settle();

    const submit = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Crear cuenta")!;
    await act(async () => {
      submit.props.onPress();
    });

    const nameField = tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;
    expect(nameField.props.errorText).toBe("Escribe un nombre para la cuenta.");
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

describe("CreateAccount — sin confirmación del servidor", () => {
  const never = () => new UnconfirmedWriteError(new Promise(() => {}));
  const press = (tree: renderer.ReactTestRenderer, title: string) =>
    act(async () => { tree.root.findAllByType(AppButton).find((b) => b.props.title === title)!.props.onPress(); });
  const nameField = (tree: renderer.ReactTestRenderer) =>
    tree.root.findAllByType(TextField).find((f) => f.props.label === "Nombre de la cuenta")!;

  it("avisa, conserva lo escrito y reintenta con el mismo intento", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
    mockedCreateAccount.mockRejectedValueOnce(never()).mockResolvedValue({ id: "acc-new" });
    const tree = await renderScreen();
    await settle();
    act(() => nameField(tree).props.onChangeText("Nequi"));
    await press(tree, "Crear cuenta");

    expect(alert).toHaveBeenCalledWith("Cambio sin confirmar", expect.stringContaining("No pudimos confirmar"));
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    expect(nameField(tree).props.value).toBe("Nequi");
    // El tipo no se puede cambiar en una cuenta que quizá ya existe.
    expect(tree.root.findByType(SelectField).props.disabled).toBe(true);

    await press(tree, "Crear cuenta");
    const [first, second] = mockedCreateAccount.mock.calls.map(([, , input]) => input.attempt);
    expect(first).toBeDefined();
    expect(second).toBe(first);
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it("al editar tampoco afirma que no se guardó", async () => {
    mockRouteParams = { account: { id: "acc-1", name: "Nequi", type: "wallet", openingBalanceMinor: 0, includeInTotal: true, sortOrder: 1 } };
    jest.spyOn(console, "error").mockImplementation(() => {});
    const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
    mockedUpdateAccount.mockRejectedValue(never());
    const tree = await renderScreen();
    await settle();
    await press(tree, "Guardar cambios");
    expect(alert).toHaveBeenCalledWith("Cambio sin confirmar", expect.not.stringContaining("No se guardó"));
    act(() => tree.unmount());
  });

  it("si no se guardó dice qué hacer", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const alert = jest.spyOn(AppDialog, "alert").mockReset().mockImplementation(() => {});
    mockRouteParams = { preset: { name: "Nequi", type: "wallet" } };
    mockedCreateAccount.mockRejectedValue(new Error("Missing or insufficient permissions."));
    const tree = await renderScreen();
    await settle();
    await press(tree, "Crear cuenta");
    expect(alert.mock.calls).toEqual([["No se guardó la cuenta", "Revisa tu conexión e inténtalo de nuevo."]]);
    act(() => tree.unmount());
  });
});

describe("CreateAccount — color", () => {
  const swatches = (tree: renderer.ReactTestRenderer) => tree.root.findAll(({ type, props }) =>
    typeof type === "string" && props.accessibilityRole === "button" && String(props.accessibilityLabel).startsWith("Color: "));
  const mark = (swatch: renderer.ReactTestInstance) =>
    swatch.findAll(({ type, props }) => typeof type === "string" && props.children === "[icon:check]");

  it("cada color tiene nombre y el elegido lleva una marca, no solo otro borde", async () => {
    const tree = await renderScreen();
    await settle();

    expect(swatches(tree).map(({ props }) => props.accessibilityLabel)).toEqual([
      "Color: Blanco", "Color: Menta", "Color: Violeta", "Color: Rosa", "Color: Naranja", "Color: Coral", "Color: Azul", "Color: Verde",
    ]);
    for (const [index, { props }] of swatches(tree).entries()) {
      act(() => props.onClick());
      const chosen = swatches(tree).filter((swatch) => swatch.props.accessibilityState.selected);
      expect(chosen.map((swatch) => swatch.props.accessibilityLabel)).toEqual([props.accessibilityLabel]);
      expect(swatches(tree).map((swatch) => mark(swatch).length)).toEqual(swatches(tree).map((_swatch, position) => position === index ? 1 : 0));

      const background = chosen[0].findAll(({ type, props: view }) => typeof type === "string" && !!StyleSheet.flatten(view.style)?.backgroundColor)[0];
      expect(getContrastRatio(mark(chosen[0])[0].props.color, StyleSheet.flatten(background.props.style).backgroundColor)).toBeGreaterThanOrEqual(3);
    }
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
