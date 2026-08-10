import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Timestamp } from "firebase/firestore";
import { RootStackParamList } from "../navigation";
import { Category } from "../models/Category";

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
