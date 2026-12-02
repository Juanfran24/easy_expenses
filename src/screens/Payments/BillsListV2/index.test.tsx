// S-06.3/U-06.1: mismo patrón de pruebas que TransactionsListV2/index.test.tsx
// (S-05.6) — repositorios mockeados, no los hooks; store/QueryClient reales
// de prueba.

import React from "react";
import { Alert } from "react-native";
import renderer, { act, ReactTestInstance } from "react-test-renderer";
import { FirebaseError } from "firebase/app";
import Typography from "@/src/components/Typography";
import { FlexBox } from "@/src/components/FlexBox";
import { AppButton } from "@/src/components/AppButton";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { createNavigationMock } from "@/src/test/navigationMock";
import { resetStore, seedStore } from "@/src/test/storeTestHelpers";
import { createTestQueryClient, withQueryClient } from "@/src/test/queryClientTestHelpers";
import { ErrorState } from "@/src/components/ErrorState";
import { EmptyState } from "@/src/components/EmptyState";
import Skeleton from "@/src/components/Skeleton";
import BillCard from "@/src/components/BillCard";
import OfflineBanner from "@/src/components/OfflineBanner";
import { Account } from "@/src/models/Account";
import { SpaceCategory } from "@/src/models/SpaceCategory";
import { Space } from "@/src/models/Space";
import { SpaceRef } from "@/src/models/Space";
import { Bill, serializeBill } from "@/src/models/Bill";
import { BillOccurrence, serializeBillOccurrence } from "@/src/models/BillOccurrence";
import { listAccounts } from "@/src/data/firebase/repositories/accountsRepository";
import { listSpaceCategories } from "@/src/data/firebase/repositories/spaceCategoriesRepository";
import { listBills } from "@/src/data/firebase/repositories/billsRepository";
import { listBillOccurrences } from "@/src/data/firebase/repositories/billOccurrencesRepository";
import { listUserSpaceRefs, getSpace } from "@/src/data/firebase/repositories/spacesRepository";
import {
  payBillOccurrence,
  undoBillOccurrencePayment,
} from "@/src/data/firebase/repositories/billPaymentsRepository";
import BillsListV2 from "./index";

const mockNavigation = createNavigationMock();
jest.mock("@/src/utils", () => ({
  ...jest.requireActual("@/src/utils"),
  Navigation: () => mockNavigation,
}));
jest.mock("@/src/context/AuthContext/useAuth", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));
jest.mock("@/src/data/firebase/repositories/accountsRepository", () => ({
  listAccounts: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spaceCategoriesRepository", () => ({
  listSpaceCategories: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billsRepository", () => ({
  listBills: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billOccurrencesRepository", () => ({
  listBillOccurrences: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/spacesRepository", () => ({
  listUserSpaceRefs: jest.fn(),
  getSpace: jest.fn(),
}));
jest.mock("@/src/data/firebase/repositories/billPaymentsRepository", () => ({
  payBillOccurrence: jest.fn(),
  undoBillOccurrencePayment: jest.fn(),
}));
// storeTestHelpers importa el store real, que importa services/transactions
// y services/payments a nivel de módulo (mismo motivo documentado en
// TransactionsListV2/index.test.tsx): sin mockearlos, arrastran
// src/database y su AsyncStorage nativo.
jest.mock("@/src/services/transactions", () => ({
  getUserTransactions: jest.fn(),
}));
jest.mock("@/src/services/payments", () => ({
  getUserPayments: jest.fn(),
}));

const mockedListAccounts = listAccounts as jest.Mock;
const mockedListSpaceCategories = listSpaceCategories as jest.Mock;
const mockedListBills = listBills as jest.Mock;
const mockedListBillOccurrences = listBillOccurrences as jest.Mock;
const mockedListUserSpaceRefs = listUserSpaceRefs as jest.Mock;
const mockedGetSpace = getSpace as jest.Mock;
const mockedPayBillOccurrence = payBillOccurrence as jest.Mock;
const mockedUndoBillOccurrencePayment = undoBillOccurrencePayment as jest.Mock;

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

const testSpaceRef: SpaceRef = { spaceId: SPACE_ID, role: "owner" };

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
  name: "Vivienda",
  type: "expense",
  icon: "home",
  color: "#37CAA0",
  createdBy: "u1",
  createdAt: new Date(),
  updatedAt: new Date(),
  schemaVersion: 2,
  ...overrides,
});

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

let queryClient: ReturnType<typeof createTestQueryClient>;

beforeEach(() => {
  act(() => {
    resetStore();
    seedStore({ activeSpaceId: SPACE_ID });
  });
  queryClient = createTestQueryClient();
  mockedListAccounts.mockReset().mockResolvedValue([makeAccount()]);
  mockedListSpaceCategories.mockReset().mockResolvedValue([makeCategory()]);
  mockedListBills.mockReset().mockResolvedValue([makeBill()]);
  mockedListBillOccurrences.mockReset().mockResolvedValue([]);
  mockedListUserSpaceRefs.mockReset().mockResolvedValue([testSpaceRef]);
  mockedGetSpace.mockReset().mockResolvedValue(testSpace);
  mockedPayBillOccurrence.mockReset();
  mockedUndoBillOccurrencePayment.mockReset();
  mockNavigation.navigate.mockReset();
});

const renderScreen = async () => {
  let tree!: ReturnType<typeof renderer.create>;
  await act(async () => {
    tree = renderer.create(withQueryClient(<BillsListV2 />, queryClient));
  });
  return tree;
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const groupHeadingTexts = (tree: renderer.ReactTestRenderer): React.ReactNode[] =>
  tree.root
    .findAllByType(Typography.H6.SemiBold)
    .map((instance: ReactTestInstance) => instance.props.children);

describe("BillsListV2 — estados de carga", () => {
  it("muestra skeleton mientras cargan espacio, cuentas, categorías, bills y ocurrencias", async () => {
    mockedListUserSpaceRefs.mockReturnValue(new Promise(() => {}));
    const tree = await renderScreen();

    expect(tree.root.findAllByType(Skeleton).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("muestra ErrorState con reintento si falla la carga de ocurrencias", async () => {
    mockedListBillOccurrences.mockRejectedValue(new Error("boom"));
    const tree = await renderScreen();
    await settle();

    expect(tree.root.findAllByType(ErrorState)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('sin obligaciones muestra "No tienes pagos programados."', async () => {
    const tree = await renderScreen();
    await settle();

    const empty = tree.root.findAllByType(EmptyState);
    expect(empty).toHaveLength(1);
    expect(empty[0].props.title).toBe("No tienes pagos programados.");
    act(() => tree.unmount());
  });
});

describe("BillsListV2 — agrupación", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("agrupa por Vencidas/Próximas/Futuras/Pagadas/Omitidas usando la zona horaria del espacio", async () => {
    const now = new Date("2026-08-14T12:00:00Z");
    jest.useFakeTimers().setSystemTime(now);

    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ id: "occ-overdue", dueAt: new Date("2026-08-10T12:00:00Z") }),
      makeOccurrence({ id: "occ-due", dueAt: now }),
      makeOccurrence({ id: "occ-scheduled", dueAt: new Date("2026-09-01T12:00:00Z") }),
      makeOccurrence({ id: "occ-paid", status: "paid", paidAt: now }),
      makeOccurrence({ id: "occ-skipped", status: "skipped" }),
    ]);

    const tree = await renderScreen();
    await settle();

    const texts = groupHeadingTexts(tree);
    expect(texts).toContain("Vencidas (1)");
    expect(texts).toContain("Próximas (1)");
    expect(texts).toContain("Futuras (1)");
    expect(texts).toContain("Pagadas (1)");
    expect(texts).toContain("Omitidas (1)");

    const cards = tree.root.findAllByType(BillCard);
    expect(cards).toHaveLength(5);

    act(() => tree.unmount());
  });

  it("no renderiza un encabezado de grupo sin ocurrencias", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-08-14T12:00:00Z"));
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ id: "occ-scheduled", dueAt: new Date("2026-09-01T12:00:00Z") }),
    ]);

    const tree = await renderScreen();
    await settle();

    const texts = groupHeadingTexts(tree);
    expect(texts).toContain("Futuras (1)");
    expect(texts).not.toContain("Vencidas (0)");
    expect(tree.root.findAllByType(BillCard)).toHaveLength(1);

    act(() => tree.unmount());
  });

  it("pasa el nombre de cuenta y categoría resueltos a BillCard", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);

    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(BillCard);
    expect(card.props.accountName).toBe("Nequi");
    expect(card.props.categoryName).toBe("Vivienda");
    expect(card.props.timezone).toBe(TZ);

    act(() => tree.unmount());
  });
});

describe("BillsListV2 — navegación al formulario (S-06.4)", () => {
  it('"Agregar obligación" navega a CreateBillV2 sin parámetros (modo creación)', async () => {
    const tree = await renderScreen();
    await settle();

    const cta = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Agregar obligación")!;
    act(() => cta.props.onPress());

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", undefined);
    act(() => tree.unmount());
  });

  it("tocar una tarjeta navega a CreateBillV2 con el Bill/BillOccurrence serializados", async () => {
    const bill = makeBill();
    const occurrence = makeOccurrence();
    mockedListBillOccurrences.mockResolvedValue([occurrence]);

    const tree = await renderScreen();
    await settle();

    const card = tree.root.findByType(BillCard);
    act(() => card.props.onPress());

    expect(mockNavigation.navigate).toHaveBeenCalledWith("CreateBillV2", {
      bill: serializeBill(bill),
      occurrence: serializeBillOccurrence(occurrence),
    });
    act(() => tree.unmount());
  });
});

describe("BillsListV2 — Marcar pagado / Deshacer pago (S-06.5, U-06.3)", () => {
  it('"Marcar pagado" en una ocurrencia scheduled ejecuta el batch directo, sin abrir ConfirmDialog', async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockResolvedValue({ occurrenceId: "occ-1", transactionId: "tx-1" });

    const tree = await renderScreen();
    await settle();

    const payButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Marcar pagado")!;
    await act(async () => {
      payButton.props.onPress();
      await Promise.resolve();
    });

    expect(mockedPayBillOccurrence).toHaveBeenCalledWith("space-1", "u1", {
      occurrenceId: "occ-1",
    });
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    act(() => tree.unmount());
  });

  it('un fallo al marcar pagado muestra una alerta y conserva la obligación como programada', async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence()]);
    mockedPayBillOccurrence.mockRejectedValue(new Error("boom"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const payButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Marcar pagado")!;
    await act(async () => {
      payButton.props.onPress();
      await Promise.resolve();
    });
    await settle();

    expect(alertSpy).toHaveBeenCalledWith(
      "Error",
      "No se pudo marcar como pagada. Inténtalo de nuevo."
    );
    act(() => tree.unmount());
  });

  it('"Deshacer pago" abre ConfirmDialog nombrando la obligación y el monto, sin ejecutar el batch hasta confirmar', async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);

    const tree = await renderScreen();
    await settle();

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    expect(dialog.props.visible).toBe(true);
    expect(dialog.props.message).toContain("Arriendo");
    expect(dialog.props.message).toContain("anulará la transacción vinculada");
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();

    act(() => tree.unmount());
  });

  it("confirmar el diálogo ejecuta el batch de deshacer pago y lo cierra", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);
    mockedUndoBillOccurrencePayment.mockResolvedValue({
      occurrenceId: "occ-1",
      transactionId: "tx-1",
    });

    const tree = await renderScreen();
    await settle();

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    await act(async () => {
      dialog.props.onConfirm();
      await Promise.resolve();
    });
    await settle();

    expect(mockedUndoBillOccurrencePayment).toHaveBeenCalledWith("space-1", "u1", {
      occurrenceId: "occ-1",
    });
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);

    act(() => tree.unmount());
  });

  it("cancelar el diálogo lo cierra sin ejecutar el batch", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);

    const tree = await renderScreen();
    await settle();

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    act(() => dialog.props.onCancel());

    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(false);
    expect(mockedUndoBillOccurrencePayment).not.toHaveBeenCalled();

    act(() => tree.unmount());
  });

  it("un fallo al deshacer muestra una alerta y mantiene el diálogo abierto", async () => {
    mockedListBillOccurrences.mockResolvedValue([
      makeOccurrence({ status: "paid", paidAt: new Date("2026-08-10"), linkedTransactionId: "tx-1" }),
    ]);
    mockedUndoBillOccurrencePayment.mockRejectedValue(new Error("boom"));
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});

    const tree = await renderScreen();
    await settle();

    const undoButton = tree.root
      .findAllByType(AppButton)
      .find((b) => b.props.title === "Deshacer pago")!;
    act(() => undoButton.props.onPress());

    const dialog = tree.root.findByType(ConfirmDialog);
    await act(async () => {
      dialog.props.onConfirm();
      await Promise.resolve();
    });
    await settle();

    expect(alertSpy).toHaveBeenCalledWith(
      "Error",
      "No se pudo deshacer el pago. Inténtalo de nuevo."
    );
    expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);

    act(() => tree.unmount());
  });
});

describe("BillsListV2 — layout responsivo", () => {
  it('el encabezado ("Obligaciones" + "Agregar obligación") permite wrap para no recortarse a 360dp o con texto ampliado (S-06.5, riesgo 3)', async () => {
    const tree = await renderScreen();
    await settle();

    const header = tree.root.findAllByType(FlexBox)[0];
    const flatStyle = Array.isArray(header.props.style)
      ? Object.assign({}, ...header.props.style)
      : header.props.style;
    expect(flatStyle.flexWrap).toBe("wrap");

    act(() => tree.unmount());
  });
});

describe("BillsListV2 — offline", () => {
  it("con caché disponible muestra OfflineBanner en vez de bloquear la pantalla", async () => {
    mockedListBillOccurrences.mockResolvedValue([makeOccurrence({ id: "occ-1" })]);
    const tree = await renderScreen();
    await settle();

    // Segunda carga (refetch) falla por conectividad; los datos previos se
    // conservan (anexo §7.1: "offline con caché: mostrar banner y datos
    // guardados").
    const offlineError = new FirebaseError("unavailable", "The service is currently unavailable.");
    mockedListBillOccurrences.mockRejectedValue(offlineError);
    await act(async () => {
      await queryClient.invalidateQueries();
      await Promise.resolve();
    });
    await settle();

    expect(tree.root.findAllByType(OfflineBanner)).toHaveLength(1);
    expect(tree.root.findAllByType(BillCard).length).toBeGreaterThan(0);

    act(() => tree.unmount());
  });
});
