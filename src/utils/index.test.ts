import { Timestamp } from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import {
  asDate,
  classifyLoadError,
  currencyStringToNumber,
  dateKeyInTimeZone,
  getCategoryTransaction,
  isCategoryInUse,
  isDefaultCategory,
  isDuplicateCategoryName,
  periodKeyInTimeZone,
  summarizeLoad,
  selectableCategories,
  toDate,
  toOptionalDate,
  transformToCurrency,
} from "./index";
import { Category } from "../models/Category";
import { Transaction } from "../models/Transaction";
import { Payment } from "../models/Payment";

describe("transformToCurrency", () => {
  it("formatea dígitos como pesos colombianos sin decimales", () => {
    expect(transformToCurrency("1000")).toContain("1.000");
  });

  it("descarta todo lo que no sea dígito antes de formatear", () => {
    expect(transformToCurrency("$ 12.345 COP")).toContain("12.345");
  });

  it("devuelve cadena vacía si no hay dígitos", () => {
    expect(transformToCurrency("abc")).toBe("");
    expect(transformToCurrency("")).toBe("");
  });

  it("formatea cero explícitamente", () => {
    expect(transformToCurrency("0")).toContain("0");
  });
});

describe("currencyStringToNumber", () => {
  it("es la inversa de transformToCurrency para un mismo monto", () => {
    const formatted = transformToCurrency("125000");
    expect(currencyStringToNumber(formatted)).toBe(125000);
  });

  it("ignora separadores de miles y símbolo de moneda", () => {
    expect(currencyStringToNumber("$ 1.234.567")).toBe(1234567);
  });
});

describe("toDate", () => {
  it("devuelve el mismo Date si ya es un Date", () => {
    const date = new Date("2026-01-15T00:00:00.000Z");
    expect(toDate(date)).toBe(date);
  });

  it("convierte un Timestamp de Firestore a Date preservando el instante", () => {
    const date = new Date("2026-03-10T12:00:00.000Z");
    const timestamp = Timestamp.fromDate(date);

    const result = toDate(timestamp);

    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBe(date.getTime());
  });

  it("lanza error si no recibe Timestamp ni Date", () => {
    expect(() => toDate("2026-01-01" as unknown as Date)).toThrow(
      "toDate: se esperaba Timestamp o Date"
    );
  });
});

describe("toOptionalDate", () => {
  it("convierte un Timestamp a Date", () => {
    const date = new Date("2026-05-01T00:00:00.000Z");
    const timestamp = Timestamp.fromDate(date);

    expect(toOptionalDate(timestamp)?.getTime()).toBe(date.getTime());
  });

  it("deja pasar un Date sin modificarlo", () => {
    const date = new Date();
    expect(toOptionalDate(date)).toBe(date);
  });

  it("deja pasar null y undefined sin lanzar", () => {
    expect(toOptionalDate(null)).toBeNull();
    expect(toOptionalDate(undefined)).toBeUndefined();
  });
});

describe("dateKeyInTimeZone", () => {
  it("crea un solo formateador por zona, no uno por fecha", () => {
    const create = jest.spyOn(Intl, "DateTimeFormat");
    for (let day = 1; day <= 28; day += 1) {
      dateKeyInTimeZone(new Date(Date.UTC(2026, 1, day, 12)), "Asia/Tokyo");
      periodKeyInTimeZone(new Date(Date.UTC(2026, 1, day, 12)), "Asia/Tokyo");
    }
    expect(create).toHaveBeenCalledTimes(1);
    create.mockRestore();
  });

  it("no mezcla zonas al reutilizar el formateador", () => {
    const newYear = new Date("2027-01-01T03:00:00Z");
    for (let round = 0; round < 2; round += 1) {
      expect(dateKeyInTimeZone(newYear, "America/Bogota")).toBe("2026-12-31");
      expect(dateKeyInTimeZone(newYear, "UTC")).toBe("2027-01-01");
      expect(periodKeyInTimeZone(newYear, "America/Bogota")).toBe("2026-12");
      expect(periodKeyInTimeZone(newYear, "UTC")).toBe("2027-01");
    }
  });
});

describe("asDate", () => {
  it("deja pasar un Date sin modificarlo", () => {
    const date = new Date();
    expect(asDate(date)).toBe(date);
  });

  it("convierte un string ISO a Date preservando el instante", () => {
    const iso = "2026-07-04T08:30:00.000Z";
    expect(asDate(iso).getTime()).toBe(new Date(iso).getTime());
  });
});

describe("getCategoryTransaction", () => {
  const categories: Category[] = [
    {
      id: "cat-1",
      name: "Transporte",
      type: "Gasto",
      icon: "directions-car",
      color: "#000",
    },
    {
      id: "cat-2",
      name: "Salario",
      type: "Ingreso",
      icon: "work",
      color: "#000",
    },
  ];

  it("devuelve el nombre de la categoría cuando el id existe", () => {
    expect(getCategoryTransaction("cat-1", categories)).toBe("Transporte");
  });

  it("devuelve 'Sin categoría' cuando el id no existe", () => {
    expect(getCategoryTransaction("no-existe", categories)).toBe(
      "Sin categoría"
    );
  });

  it("devuelve 'Sin categoría' si categories no es un array", () => {
    expect(
      getCategoryTransaction("cat-1", undefined as unknown as Category[])
    ).toBe("Sin categoría");
  });
});

describe("summarizeLoad", () => {
  const offline = new FirebaseError("unavailable", "offline");
  const ready = { data: [], error: null };

  it("bloquea si falta alguna fuente, aunque las demás estén cargadas", () => {
    const { blockingMessage, isInitialLoading } = summarizeLoad([ready, { data: undefined, error: offline }]);
    expect(blockingMessage).toBe("Sin conexión. Revisa tu internet e inténtalo de nuevo.");
    expect(isInitialLoading).toBe(false);
  });

  it("con todo cargado, un fallo al releer no bloquea y avisa si es por la conexión", () => {
    expect(summarizeLoad([ready, { data: [1], error: offline }])).toEqual({ blockingMessage: null, isInitialLoading: false, offline: true });
    expect(summarizeLoad([{ data: [1], error: new Error("otro") }]).offline).toBe(false);
  });

  it("sigue cargando mientras falte alguna fuente", () => {
    expect(summarizeLoad([ready, { data: undefined, error: null }]).isInitialLoading).toBe(true);
  });
});

describe("classifyLoadError", () => {
  it("clasifica firestore/unavailable como offline, con el copy del anexo §7.1", () => {
    const error = new FirebaseError("unavailable", "The service is currently unavailable.");
    const result = classifyLoadError(error);
    expect(result.offline).toBe(true);
    expect(result.message).toBe(
      "Sin conexión. Revisa tu internet e inténtalo de nuevo."
    );
  });

  it("clasifica auth/network-request-failed como offline", () => {
    const error = new FirebaseError(
      "auth/network-request-failed",
      "A network error has occurred."
    );
    expect(classifyLoadError(error).offline).toBe(true);
  });

  it("clasifica un FirebaseError de otro código como error genérico, no offline", () => {
    const error = new FirebaseError("permission-denied", "Missing or insufficient permissions.");
    const result = classifyLoadError(error);
    expect(result.offline).toBe(false);
    expect(result.message).toBe(
      "No pudimos cargar la información. Inténtalo de nuevo."
    );
  });

  it("clasifica un Error genérico (no FirebaseError) como error genérico, no offline", () => {
    const result = classifyLoadError(new Error("boom"));
    expect(result.offline).toBe(false);
    expect(result.message).toBe(
      "No pudimos cargar la información. Inténtalo de nuevo."
    );
  });
});

describe("isDefaultCategory", () => {
  it("reconoce el id sintético de las categorías por defecto", () => {
    expect(
      isDefaultCategory({
        id: "default-Gasto-Otros",
        name: "Otros",
        type: "Gasto",
        icon: "category",
        color: "#000",
      })
    ).toBe(true);
  });

  it("no marca como por defecto una categoría con id real de Firestore", () => {
    expect(
      isDefaultCategory({
        id: "aBc123",
        name: "Otros",
        type: "Gasto",
        icon: "category",
        color: "#000",
      })
    ).toBe(false);
  });
});

describe("selectableCategories — S-02.4 (plan §9.1: archivada se lee en históricos, no se selecciona en registros nuevos)", () => {
  const categories: Category[] = [
    { id: "c1", name: "Salario", type: "Ingreso", icon: "work", color: "#000" },
    {
      id: "c2",
      name: "Freelance",
      type: "Ingreso",
      icon: "work",
      color: "#000",
      archivedAt: new Date("2026-01-01"),
    },
    { id: "c3", name: "Transporte", type: "Gasto", icon: "car", color: "#000" },
  ];

  it("filtra por tipo y excluye las archivadas", () => {
    expect(selectableCategories(categories, "Ingreso").map((c) => c.id)).toEqual([
      "c1",
    ]);
  });

  it("conserva una categoría archivada si está en keepIds (edición de un registro existente)", () => {
    expect(
      selectableCategories(categories, "Ingreso", ["c2"]).map((c) => c.id)
    ).toEqual(["c1", "c2"]);
  });
});

describe("isCategoryInUse", () => {
  const transactions = [
    { category: "c1" },
  ] as Transaction[];
  const payments = [
    { categories: ["c3"] },
  ] as Payment[];

  it("detecta uso en transacciones", () => {
    expect(isCategoryInUse("c1", transactions, payments)).toBe(true);
  });

  it("detecta uso en pagos", () => {
    expect(isCategoryInUse("c3", transactions, payments)).toBe(true);
  });

  it("devuelve false si no hay ninguna referencia", () => {
    expect(isCategoryInUse("sin-uso", transactions, payments)).toBe(false);
  });
});

describe("isDuplicateCategoryName", () => {
  const categories: Category[] = [
    { id: "c1", name: "Transporte", type: "Gasto", icon: "car", color: "#000" },
    { id: "c2", name: "Transporte", type: "Ingreso", icon: "car", color: "#000" },
  ];

  it("detecta un duplicado ignorando mayúsculas y espacios, dentro del mismo tipo", () => {
    expect(isDuplicateCategoryName(categories, "  transporte  ", "Gasto")).toBe(
      true
    );
  });

  it("no considera duplicado un mismo nombre en un tipo distinto", () => {
    expect(isDuplicateCategoryName(categories, "Transporte", "Ingreso", "c2")).toBe(
      false
    );
  });

  it("excluye la propia categoría al editar (no se compara consigo misma)", () => {
    expect(isDuplicateCategoryName(categories, "Transporte", "Gasto", "c1")).toBe(
      false
    );
  });

  it("devuelve false para un nombre nuevo", () => {
    expect(isDuplicateCategoryName(categories, "Suscripciones", "Gasto")).toBe(
      false
    );
  });
});
