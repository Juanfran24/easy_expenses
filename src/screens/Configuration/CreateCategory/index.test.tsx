// S-02.4: antes de esta sesión, esta pantalla solo podía crear categorías.
// Ahora también edita (reutilizando la misma pantalla, en vez de duplicar
// el selector de ícono/color) y bloquea nombres duplicados dentro del mismo
// tipo (anexo §8.8: "normalizar el nombre dentro del tipo para evitar
// duplicados").

import React from "react";
import { Alert, TouchableOpacity } from "react-native";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { Category } from "@/src/models/Category";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { createCategory, updateCategory } from "@/src/services/categories";
import CreateCategory from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));

let mockRouteParams: { category?: Category & { id: string } } = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useRoute: () => ({ params: mockRouteParams }),
}));

// El store importa los tres servicios a nivel de módulo; sin mock explícito
// para cada uno, jest.mock (sin factory) igual ejecutaría el módulo real de
// transacciones/pagos, que arrastra src/database (Firebase + AsyncStorage,
// sin módulo nativo en este entorno). Mismo patrón que
// Transactions/index.test.tsx y Payments/index.test.tsx.
jest.mock("@/src/services/categories", () => ({
  createCategory: jest.fn(),
  updateCategory: jest.fn(),
  getUserCategories: jest.fn(),
}));
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedCreateCategory = createCategory as jest.Mock;
const mockedUpdateCategory = updateCategory as jest.Mock;

const categories: Category[] = [
  { id: "cat-1", name: "Salario", type: "Ingreso", icon: "work", color: "#000" },
];

beforeEach(() => {
  act(() => {
    resetStore();
  });
  seedStore({ categories });
  mockRouteParams = {};
  mockedCreateCategory.mockReset();
  mockedUpdateCategory.mockReset();
});

const findAncestorTouchable = (node: ReactTestInstance): ReactTestInstance => {
  let current: ReactTestInstance | null = node;
  while (current && current.type !== TouchableOpacity) {
    current = current.parent;
  }
  if (!current) throw new Error("No se encontró un TouchableOpacity ancestro");
  return current;
};

const fillCreateForm = (tree: ReturnType<typeof renderer.create>, name: string) => {
  const nameInput = tree.root.findByType(AppTextInput);
  act(() => {
    nameInput.props.onChangeText(name);
  });
  const [iconInstance] = tree.root.findAllByProps({ name: "restaurant" });
  act(() => {
    findAncestorTouchable(iconInstance).props.onPress();
  });
};

describe("CreateCategory — creación", () => {
  it("bloquea un nombre duplicado dentro del mismo tipo y no llama al servicio", async () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<CreateCategory />);
    });

    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    fillCreateForm(tree, "  salario  ");

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Crear categoría")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(alertSpy).toHaveBeenCalledWith(
      "Categoría duplicada",
      expect.stringContaining("ingreso")
    );
    expect(mockedCreateCategory).not.toHaveBeenCalled();
    alertSpy.mockRestore();
    act(() => tree.unmount());
  });

  it("crea la categoría cuando el nombre no está duplicado", async () => {
    mockedCreateCategory.mockResolvedValue({
      id: "cat-new",
      name: "Transporte",
      type: "Ingreso",
      icon: "restaurant",
      color: "#FAFAFA",
    });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<CreateCategory />);
    });
    fillCreateForm(tree, "Transporte");

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Crear categoría")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedCreateCategory).toHaveBeenCalledTimes(1);
    expect(mockNavigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe("CreateCategory — edición", () => {
  const editingCategory = {
    id: "cat-1",
    name: "Salario",
    type: "Ingreso" as const,
    icon: "work",
    color: "#37CAA0",
  };

  beforeEach(() => {
    mockRouteParams = { category: editingCategory };
  });

  it("precarga los valores existentes y no permite cambiar el tipo", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<CreateCategory />);
    });

    const nameInput = tree.root.findByType(AppTextInput);
    expect(nameInput.props.value).toBe("Salario");
    expect(tree.root.findAllByType(AppRadio)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("guarda cambios llamando a updateCategory, no a createCategory", async () => {
    mockedUpdateCategory.mockResolvedValue({ id: "cat-1", name: "Sueldo" });
    jest.spyOn(Alert, "alert").mockImplementation(() => {});

    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<CreateCategory />);
    });

    const nameInput = tree.root.findByType(AppTextInput);
    act(() => {
      nameInput.props.onChangeText("Sueldo");
    });

    const submit = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Guardar cambios")!;
    await act(async () => {
      submit.props.onPress();
    });

    expect(mockedUpdateCategory).toHaveBeenCalledWith(
      "cat-1",
      expect.objectContaining({ name: "Sueldo" })
    );
    expect(mockedCreateCategory).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
