import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Timestamp } from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import { RootStackParamList } from "../navigation";
import { Category } from "../models/Category";
import { Transaction } from "../models/Transaction";
import { Payment } from "../models/Payment";
import { formatterByZone } from "./dateFormat";

export const Navigation = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return navigation;
};

// Firestore devuelve Timestamp en vez de Date al leer los documentos.
// Usar solo donde el modelo exige un Date (Transaction.date, Payment.expirationDate);
// para createdAt/updatedAt (opcionales) usar toOptionalDate.
export const toDate = (value: Timestamp | Date): Date => {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  throw new Error("toDate: se esperaba Timestamp o Date");
};

export const toOptionalDate = (
  value: Timestamp | Date | null | undefined
): Date | null | undefined =>
  value instanceof Timestamp ? value.toDate() : value;

// Coerción defensiva a nivel de pantalla para un valor que puede llegar como
// Date real o como string ISO (p.ej. desde SerializedTransaction).
export const asDate = (value: Date | string): Date =>
  value instanceof Date ? value : new Date(value);

// Plan §9.1: "las fechas de periodo se calculan en la zona horaria del
// espacio, no con el huso local implícito del dispositivo." Extraído de
// features/bills/billInvariants.ts (S-06.1) a este módulo compartido en
// S-07.1, segundo consumidor real (features/recurrence/recurrenceEngine.ts
// necesita la misma clave de día calendario para IDs deterministas de
// ocurrencia) — mismo criterio que combineDateKeepingTime arriba.
const dateKeyFormatter = formatterByZone("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const dateKeyInTimeZone = (date: Date, timezone: string): string =>
  dateKeyFormatter(timezone).format(date);

export const periodKeyInTimeZone = (date: Date, timezone: string): string =>
  dateKeyInTimeZone(date, timezone).slice(0, 7);

// Combina la fecha elegida en AppDateField (solo día) con la hora que ya
// tenía el valor previo — AppDateField no ofrece selector de hora todavía
// (DateTimeField, anexo §6.1, sigue sin construirse). Extraído de
// CreateTransactionV2 (S-05.5) a este módulo compartido en S-06.4, segundo
// consumidor real (CreateBillV2, donde "fecha y hora de vencimiento" tiene
// el mismo límite).
export const combineDateKeepingTime = (datePart: Date, timeSource: Date): Date => {
  const combined = new Date(datePart);
  combined.setHours(
    timeSource.getHours(),
    timeSource.getMinutes(),
    timeSource.getSeconds(),
    timeSource.getMilliseconds()
  );
  return combined;
};

export const transformToCurrency = (value: string) => {
  // Elimina todo lo que no sea dígito
  const digitsOnly = value.replace(/\D/g, "");
  if (!digitsOnly) return "";

  // Convierte a número
  const numberValue = Number(digitsOnly);

  // Formatea con separador de miles y sin decimales
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numberValue);
};

// Inverso de transformToCurrency: de un string formateado como moneda a un
// número entero (mismo comportamiento que ya usaban las pantallas de forms).
export const currencyStringToNumber = (value: string): number =>
  parseInt(value.replace(/\D/g, ""), 10);

export interface LoadErrorInfo {
  message: string;
  offline: boolean;
}

// Códigos que Firebase (Auth y Firestore) usa cuando la causa real es falta
// de conectividad, no un error de datos/permisos. No hay detector de red
// dedicado en el proyecto (NetInfo/expo-network): esta clasificación se
// apoya en lo que la propia SDK ya distingue al fallar una consulta.
const OFFLINE_ERROR_CODES = new Set(["unavailable", "auth/network-request-failed"]);

// S-02.2 (anexo UI/UX §7.1): copys base para que la app deje de convertir
// un error de red en una lista vacía silenciosa.
export const classifyLoadError = (error: unknown): LoadErrorInfo => {
  const code = error instanceof FirebaseError ? error.code : undefined;
  if (code && OFFLINE_ERROR_CODES.has(code)) {
    return {
      offline: true,
      message:
        "Sin conexión. Revisa tu internet e inténtalo de nuevo.",
    };
  }
  return {
    offline: false,
    message: "No pudimos cargar la información. Inténtalo de nuevo.",
  };
};

// Para pantallas que combinan varias consultas: si falta una, pintar el resto
// daría un total parcial o un «no tienes…» falso. Con todo cargado, un fallo
// al releer no bloquea.
export const summarizeLoad = (queries: { data: unknown; error: unknown }[]) => {
  const missing = queries.filter(({ data }) => data === undefined);
  const failed = missing.find(({ error }) => error);
  return {
    blockingMessage: failed ? classifyLoadError(failed.error).message : null,
    isInitialLoading: !failed && missing.length > 0,
    offline: queries.some(({ error }) => classifyLoadError(error).offline),
  };
};

export const getCategoryTransaction = (
  idCategory: string,
  categories: Category[]
) => {
  if (!Array.isArray(categories)) {
    return "Sin categoría";
  }
  const category = categories.find((cat) => cat.id === idCategory);
  return category ? category.name : "Sin categoría";
};

// S-02.4: las categorías por defecto (store/index.ts#DEFAULT_CATEGORIES) usan
// un id sintético ("default-Tipo-Nombre"), no un documento real de Firestore
// — materializarlas es el trabajo de normalización ya agendado en S-05.2, no
// de esta sesión. Mientras tanto no se pueden editar ni archivar.
export const isDefaultCategory = (category: Category): boolean =>
  (category.id ?? "").startsWith("default-");

export const isCategoryArchived = (category: Category): boolean =>
  !!category.archivedAt;

// Plan §9.1: "una cuenta o categoría archivada se puede leer en históricos,
// pero no seleccionar en registros nuevos". `keepIds` conserva en la lista
// una categoría ya archivada si el registro que se está editando la tiene
// asignada, para que el campo no quede en blanco.
export const selectableCategories = (
  categories: Category[],
  type: Category["type"],
  keepIds: string[] = []
): Category[] =>
  categories.filter(
    (category) =>
      category.type === type &&
      (!isCategoryArchived(category) || keepIds.includes(category.id ?? ""))
  );

export const isCategoryInUse = (
  categoryId: string,
  transactions: Transaction[],
  payments: Payment[]
): boolean =>
  transactions.some((tx) => tx.category === categoryId) ||
  payments.some((payment) => payment.categories.includes(categoryId));

// Anexo §8.8: "normalizar el nombre dentro del tipo para evitar duplicados".
// Compara sin espacios sobrantes ni distinguir mayúsculas/minúsculas, dentro
// del mismo tipo (Ingreso/Gasto); `excludeId` deja pasar la propia categoría
// al editarla.
export const isDuplicateCategoryName = (
  categories: Category[],
  name: string,
  type: Category["type"],
  excludeId?: string
): boolean => {
  const normalized = name.trim().toLowerCase();
  return categories.some(
    (category) =>
      category.id !== excludeId &&
      category.type === type &&
      category.name.trim().toLowerCase() === normalized
  );
};
