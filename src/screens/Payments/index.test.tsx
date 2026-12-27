// U-00.1 — baseline visual de una de las "pantallas actuales tal como están
// hoy". Congela el comportamiento presente antes de que PR-06 (S-06.3,
// S-06.4, U-06.1 ... U-06.3) reemplace Pagos por Obligaciones y separe
// formulario de listado. No es snapshot de imagen: verifica estructura y
// datos mediante react-test-renderer.
//
// S-04.2: categorías migró de Zustand a React Query (useCategories); el
// fixture ya no se siembra con seedStore, se mockea el repositorio y la
// pantalla se monta bajo un QueryClientProvider de prueba. `payments` sigue
// en el store (sin migrar en esta sesión), así que seedStore se mantiene
// para ese campo.

import React from "react";
import { Animated, Text } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import renderer, { act } from "react-test-renderer";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { Payment } from "@/src/models/Payment";
import { Category } from "@/src/models/Category";
import MultiSelectWithChips from "@/src/components/MultiSelect";
import PaymentCard from "@/src/components/PaymentCard";
import { AppButton } from "@/src/components/AppButton";
import { createPayment, updatePayment, deletePayment } from "@/src/services/payments";
import { listCategories } from "@/src/data/firebase/repositories/categoriesRepository";
import Payments from "./index";

// La pantalla renderiza MultiSelectWithChips (fuente de pago y categoría),
// que anima dropdownAnim desde su propio montaje igual que AppComboBox. Sin
// este stub síncrono, el Animated.timing real queda pendiente y dispara ya
// con el entorno de Jest de este archivo desmontado.
let timingSpy: jest.SpyInstance;

beforeAll(() => {
  timingSpy = jest.spyOn(Animated, "timing").mockReturnValue({
    start: (callback?: Animated.EndCallback) => callback?.({ finished: true }),
    stop: () => {},
    reset: () => {},
  } as unknown as Animated.CompositeAnimation);
});

afterAll(() => {
  timingSpy.mockRestore();
});

const mockNavigation = createNavigationMock();

jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));

jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

// Ver el mismo comentario en screens/Transactions/index.test.tsx: el store
// importa transacciones/pagos a nivel de módulo y arrastraría src/database
// (Firebase + AsyncStorage) sin una factory explícita para cada uno. Jest
// hoista jest.mock por encima de todos los imports sin importar su posición
// textual, así que este orden es solo para que import/first no proteste.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
  deleteTransaction: jest.fn(),
  createTransaction: jest.fn(),
  updateTransaction: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/categoriesRepository", () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
  createPayment: jest.fn(),
  updatePayment: jest.fn(),
  deletePayment: jest.fn(),
}));

const mockedCreatePayment = createPayment as jest.Mock;
const mockedUpdatePayment = updatePayment as jest.Mock;
const mockedDeletePayment = deletePayment as jest.Mock;
const mockedListCategories = listCategories as jest.Mock;

const categories: Category[] = [
  { id: "cat-income-1", name: "Salario", type: "Ingreso", icon: "work", color: "#000" },
  { id: "cat-expense-1", name: "Arriendo", type: "Gasto", icon: "home", color: "#000" },
];

const payments: Payment[] = [
  {
    id: "pay-1",
    name: "Arriendo",
    amount: 800000,
    expirationDate: new Date("2026-03-01T00:00:00.000Z"),
    paymentSources: ["cat-income-1"],
    categories: ["cat-expense-1"],
    alertDaysBefore: 3,
  },
];

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
  });
  queryClient = createTestQueryClient();
  mockedCreatePayment.mockReset();
  mockedUpdatePayment.mockReset();
  mockedDeletePayment.mockReset();
  mockedListCategories.mockReset().mockResolvedValue(categories);
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<Payments />, queryClient));
  });
  return tree;
};

describe("Payments", () => {
  it("renderiza los pagos existentes del store (Payments no carga datos por sí sola al montar)", async () => {
    seedStore({ payments });

    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Arriendo");
    act(() => tree.unmount());
  });

  it("muestra el estado vacío cuando no hay pagos", async () => {
    seedStore({ payments: [] });

    const tree = await renderScreen();

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts).toContain("Agrega tu primer pago.");
    act(() => tree.unmount());
  });

  it("muestra errores de campos requeridos al enviar el formulario vacío", async () => {
    seedStore({ payments: [] });

    const tree = await renderScreen();

    const submitButton = tree.root
      .findAllByProps({ title: "Agregar pago" })[0];

    await act(async () => {
      submitButton.props.onPress();
    });

    const texts = tree.root.findAllByType(Text).map((t) => t.props.children);
    expect(texts.filter((t) => t === "Campo requerido").length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("no ofrece una categoría archivada para un pago nuevo (plan §9.1)", async () => {
    const categoriesWithArchived: Category[] = [
      ...categories,
      {
        id: "cat-expense-archived",
        name: "Suscripciones",
        type: "Gasto",
        icon: "home",
        color: "#000",
        archivedAt: new Date("2026-01-01"),
      },
    ];
    mockedListCategories.mockResolvedValue(categoriesWithArchived);
    seedStore({ payments: [] });

    const tree = await renderScreen();

    const categoryPicker = tree.root
      .findAllByType(MultiSelectWithChips)
      .find((p) => p.props.label === "Categoría")!;

    expect(
      categoryPicker.props.options.map((o: { value: string }) => o.value)
    ).not.toContain("cat-expense-archived");
    act(() => tree.unmount());
  });

  it("el borrado de PaymentCard ya no es una acción muerta: pide confirmación y llama a deletePayment", async () => {
    mockedDeletePayment.mockResolvedValue(undefined);
    seedStore({ payments });

    let confirmHandler: (() => void) | undefined;
    jest.spyOn(AppDialog, "alert").mockImplementation((_title, _msg, buttons) => {
      confirmHandler = buttons?.[1]?.onPress as (() => void) | undefined;
    });

    const tree = await renderScreen();

    const card = tree.root.findByType(PaymentCard);
    expect(card.props.onDelete).toBeDefined();

    act(() => {
      card.props.onDelete();
    });
    await act(async () => {
      confirmHandler?.();
    });

    expect(mockedDeletePayment).toHaveBeenCalledWith("pay-1");
    act(() => tree.unmount());
  });

  it("crear un pago nuevo sí arranca sin pagar (isPaid: false, paidDate: null)", async () => {
    mockedCreatePayment.mockResolvedValue({
      id: "pay-new",
      name: "Netflix",
      amount: 10000,
      expirationDate: new Date("2026-04-01T00:00:00.000Z"),
      paymentSources: ["cat-income-1"],
      categories: ["cat-expense-1"],
      alertDaysBefore: 3,
      isPaid: false,
      paidDate: null,
    });
    seedStore({ payments: [] });

    const tree = await renderScreen();

    act(() => {
      tree.root.findByProps({ label: "Nombre del pago" }).props.onChangeText("Netflix");
      tree.root.findByProps({ label: "Valor a pagar" }).props.onChangeText("10000");
    });
    const [sourcesPicker, categoryPicker] = tree.root.findAllByType(MultiSelectWithChips);
    act(() => {
      sourcesPicker.props.onSelectionChange(["cat-income-1"]);
      categoryPicker.props.onSelectionChange(["cat-expense-1"]);
      tree.root.findByProps({ label: "Generar alerta" }).props.onValueChange("3");
    });

    const submitButton = tree.root.findAllByProps({ title: "Agregar pago" })[0];
    await act(async () => {
      submitButton.props.onPress();
    });

    expect(mockedCreatePayment).toHaveBeenCalledWith(
      expect.objectContaining({ isPaid: false, paidDate: null })
    );
    act(() => tree.unmount());
  });

  it("editar un pago ya pagado no reabre el pago: no envía isPaid ni paidDate (S-02.5)", async () => {
    const paidPayment: Payment = {
      ...payments[0],
      isPaid: true,
      paidDate: new Date("2026-02-15T00:00:00.000Z"),
    };
    mockedUpdatePayment.mockResolvedValue({ id: "pay-1" });
    seedStore({ payments: [paidPayment] });

    const tree = await renderScreen();

    const card = tree.root.findByType(PaymentCard);
    act(() => {
      card.props.onEdit(paidPayment);
    });

    const submitButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Actualizar pago")!;
    await act(async () => {
      submitButton.props.onPress();
    });

    expect(mockedUpdatePayment).toHaveBeenCalledTimes(1);
    const [, payload] = mockedUpdatePayment.mock.calls[0];
    expect(payload).not.toHaveProperty("isPaid");
    expect(payload).not.toHaveProperty("paidDate");
    act(() => tree.unmount());
  });
});
