// S-05.5: formulario de transacción v2. Mismo patrón de pruebas que
// CreateAccount.test.tsx (S-04.4) — repositorios mockeados, no los hooks.

import React from "react";
import { Alert } from "react-native";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import { AppSelect } from "@/src/components/Inputs/AppSelect";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { ErrorState } from "@/src/components/ErrorState";
import { Account } from "@/src/models/Account";
import { Space } from "@/src/models/Space";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { FinanceTransaction, SerializedFinanceTransaction } from "@/src/models/FinanceTransaction";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import {
  getSpaceCategory,
  listSpaceCategories,
} from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import {
  createTransaction,
  listTransactions,
  updateTransaction,
} from "@/src/data/firebase/repositories/transactionsRepository";
import { getSpace, listUserSpaceRefs } from "@/src/data/firebase/repositories/spacesRepository";
import CreateTransactionV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

type RouteParams = {
  type?: "income" | "expense" | "transfer";
  isEditing?: boolean;
  transaction?: SerializedFinanceTransaction;
};
let mockRouteParams: RouteParams | undefined = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));

jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
  getSpaceCategory: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/transactionsRepository", () => ({
  listTransactions: jest.fn(),
  createTransaction: jest.fn(),
  updateTransaction: jest.fn(),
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
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedGetSpaceCategory = getSpaceCategory as jest.Mock;
const mockedListTransactions = listTransactions as jest.Mock;
const mockedCreateTransaction = createTransaction as jest.Mock;
const mockedUpdateTransaction = updateTransaction as jest.Mock;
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
  ...overrides,
});

const makeCategory = (overrides: Partial<SpaceCategory> = {}): SpaceCategory => ({
  id: "cat-1",
  name: "Mercado",
  type: "expense",
  icon: "cart",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

const makeTransaction = (overrides: Partial<FinanceTransaction> = {}): FinanceTransaction => ({
  id: "tx-1",
  type: "expense",
  status: "posted",
  amountMinor: 10_000,
  currency: "COP",
  occurredAt: new Date("2026-08-01"),
  accountId: "acc-1",
  categoryId: "cat-1",
  createdBy: "u1",
  updatedBy: "u1",
  createdAt: new Date("2026-08-01"),
  updatedAt: new Date("2026-08-01"),
  schemaVersion: 2,
  ...overrides,
});

const existingAccounts: Account[] = [
  makeAccount({ id: "acc-1", name: "Nequi" }),
  makeAccount({ id: "acc-2", name: "Bancolombia" }),
];
const existingCategories: SpaceCategory[] = [
  makeCategory({ id: "cat-1", name: "Mercado", type: "expense" }),
  makeCategory({ id: "cat-2", name: "Salario", type: "income" }),
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  mockRouteParams = {};
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: "space-1" });
  });
  queryClient = createTestQueryClient();
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([{ spaceId: "space-1", role: "owner" }]);
  mockedGetSpace.mockReset().mockResolvedValue(personalSpace);
  mockedListAccounts.mockReset().mockResolvedValue(existingAccounts);
  mockedListSpaceCategories.mockReset().mockResolvedValue(existingCategories);
  mockedGetSpaceCategory.mockReset();
  mockedListTransactions.mockReset().mockResolvedValue([]);
  mockedCreateTransaction.mockReset();
  mockedUpdateTransaction.mockReset();
  mockNavigation.goBack.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<CreateTransactionV2 />, queryClient));
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const selectByLabel = (
  tree: ReturnType<typeof renderer.create>,
  label: string
) => tree.root.findAllByType(AppSelect).find((s) => s.props.label === label)!;

// El tipo (Gasto/Ingreso/Transferencia) y "Naturaleza" (Fijo/Variable, solo
// gasto) son ambos AppRadio — desambiguar por label, nunca findByType a secas.
const typeRadio = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(AppRadio).find((r) => r.props.label === "Tipo")!;

describe("CreateTransactionV2 — creación", () => {
  it("por defecto abre en tipo gasto y sin categoría no deja guardar", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    const amountInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Monto")!;
    act(() => {
      amountInput.props.onChangeText("50000");
    });

    const accountSelect = selectByLabel(tree, "Cuenta origen");
    act(() => {
      accountSelect.props.onValueChange("acc-1");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar transacción")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith("Error", "Selecciona una categoría.");
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("rechaza un monto cero antes de llamar al repositorio", async () => {
    const tree = await renderScreen();
    await settle();

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar transacción")!;
    await act(async () => {
      submit.props.onPress();
    });

    const amountInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Monto")!;
    expect(amountInput.props.error).toBe(true);
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("crea un gasto con cuenta, categoría y moneda del espacio activo", async () => {
    mockedCreateTransaction.mockResolvedValue({ id: "tx-new" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => {
      tree.root
        .findAllByType(AppTextInput)
        .find((i) => i.props.label === "Monto")!
        .props.onChangeText("50000");
    });
    act(() => {
      selectByLabel(tree, "Cuenta origen").props.onValueChange("acc-1");
    });
    act(() => {
      selectByLabel(tree, "Categoría").props.onValueChange("cat-1");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar transacción")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateTransaction).toHaveBeenCalledWith(
      "space-1",
      "u1",
      expect.objectContaining({
        type: "expense",
        amountMinor: 50_000,
        currency: "COP",
        accountId: "acc-1",
        categoryId: "cat-1",
      })
    );
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it("una transferencia no ofrece categoría", async () => {
    const tree = await renderScreen();
    await settle();

    act(() => {
      typeRadio(tree).props.onValueChange("transfer");
    });

    expect(tree.root.findAllByType(AppSelect).some((s) => s.props.label === "Categoría")).toBe(
      false
    );
    expect(selectByLabel(tree, "Cuenta origen")).toBeTruthy();
    expect(selectByLabel(tree, "Cuenta destino")).toBeTruthy();
    act(() => tree.unmount());
  });

  it("rechaza una transferencia con la misma cuenta de origen y destino", async () => {
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => {
      typeRadio(tree).props.onValueChange("transfer");
    });
    act(() => {
      tree.root
        .findAllByType(AppTextInput)
        .find((i) => i.props.label === "Monto")!
        .props.onChangeText("50000");
    });
    act(() => {
      selectByLabel(tree, "Cuenta origen").props.onValueChange("acc-1");
    });
    act(() => {
      selectByLabel(tree, "Cuenta destino").props.onValueChange("acc-1");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar transacción")!;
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

  it("crea una transferencia válida entre dos cuentas distintas", async () => {
    mockedCreateTransaction.mockResolvedValue({ id: "tx-new" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    act(() => {
      typeRadio(tree).props.onValueChange("transfer");
    });
    act(() => {
      tree.root
        .findAllByType(AppTextInput)
        .find((i) => i.props.label === "Monto")!
        .props.onChangeText("15000");
    });
    act(() => {
      selectByLabel(tree, "Cuenta origen").props.onValueChange("acc-1");
    });
    act(() => {
      selectByLabel(tree, "Cuenta destino").props.onValueChange("acc-2");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar transacción")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateTransaction).toHaveBeenCalledWith(
      "space-1",
      "u1",
      expect.objectContaining({
        type: "transfer",
        sourceAccountId: "acc-1",
        destinationAccountId: "acc-2",
      })
    );
    const payload = mockedCreateTransaction.mock.calls[0][2];
    expect(payload.categoryId).toBeUndefined();
    expect(payload.accountId).toBeUndefined();
    act(() => tree.unmount());
  });

  it("no selecciona una sugerencia reciente sola, pero al tocarla sí", async () => {
    mockedListTransactions.mockResolvedValue([
      makeTransaction({ id: "tx-recent", type: "expense", accountId: "acc-2", categoryId: "cat-1" }),
    ]);
    const tree = await renderScreen();
    await settle();

    const accountSelectBefore = selectByLabel(tree, "Cuenta origen");
    expect(accountSelectBefore.props.value).toBe("");

    // El chip de sugerencia es el único elemento del árbol con
    // accessibilityRole="button" explícito (AppButton/AppSelect no lo fijan).
    const chip = tree.root
      .findAllByProps({ accessibilityRole: "button" })
      .find((node) => typeof node.props.onPress === "function")!;

    act(() => {
      chip.props.onPress();
    });

    const accountSelectAfter = selectByLabel(tree, "Cuenta origen");
    expect(accountSelectAfter.props.value).toBe("acc-2");
    act(() => tree.unmount());
  });
});

describe("CreateTransactionV2 — edición", () => {
  const editingTransaction: SerializedFinanceTransaction = {
    id: "tx-1",
    type: "expense",
    status: "posted",
    amountMinor: 20_000,
    currency: "COP",
    occurredAt: new Date("2026-08-01").toISOString(),
    accountId: "acc-1",
    categoryId: "cat-1",
    note: "Nota original",
    createdBy: "u1",
    updatedBy: "u1",
    createdAt: new Date("2026-08-01").toISOString(),
    updatedAt: new Date("2026-08-01").toISOString(),
    schemaVersion: 2,
  };

  beforeEach(() => {
    mockRouteParams = { isEditing: true, transaction: editingTransaction };
  });

  it("precarga los valores existentes y no permite cambiar el tipo", async () => {
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(AppRadio).some((r) => r.props.label === "Tipo")).toBe(false);

    const noteInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Nota (opcional)")!;
    expect(noteInput.props.value).toBe("Nota original");
    act(() => tree.unmount());
  });

  it("guarda cambios llamando a updateTransaction, no a createTransaction", async () => {
    mockedUpdateTransaction.mockResolvedValue({ id: "tx-1" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const tree = await renderScreen();
    await settle();

    const noteInput = tree.root
      .findAllByType(AppTextInput)
      .find((i) => i.props.label === "Nota (opcional)")!;
    act(() => {
      noteInput.props.onChangeText("Nota editada");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Guardar cambios")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedUpdateTransaction).toHaveBeenCalledWith(
      "space-1",
      "tx-1",
      "u1",
      expect.objectContaining({ note: "Nota editada", accountId: "acc-1", categoryId: "cat-1" })
    );
    expect(mockedCreateTransaction).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe("CreateTransactionV2 — error al cargar cuentas/categorías", () => {
  it("muestra ErrorState con reintento", async () => {
    mockedListAccounts.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });
});

// anexo §12.3: evidencia visual mínima por estado (datos/vacío/carga/error).
// Sin captura real de dispositivo esta sesión (documentado en el cierre de
// la ficha); estas pruebas cubren "vacío" y "carga" a nivel de componente,
// mismo nivel que ya cubren el resto de pantallas de este PR.
describe("CreateTransactionV2 — estados vacío y de carga", () => {
  it('sin categorías v2 todavía, el selector muestra "No hay categorías todavía"', async () => {
    mockedListSpaceCategories.mockResolvedValue([]);
    const tree = await renderScreen();
    await settle();

    expect(selectByLabel(tree, "Categoría").props.placeholder).toBe("No hay categorías todavía");
    act(() => tree.unmount());
  });

  it('mientras cargan las cuentas, el selector muestra "Cargando cuentas..."', async () => {
    mockedListAccounts.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(selectByLabel(tree, "Cuenta origen").props.placeholder).toBe("Cargando cuentas...");
    act(() => tree.unmount());
  });
});
