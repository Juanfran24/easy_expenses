import type { SpaceCategory, SpaceCategoryType } from "@/src/models/SpaceCategory";
import { appearanceSwatches } from "@/src/shared/theme/appearanceSwatches";

export type SuggestedCategory = Pick<SpaceCategory, "name" | "type" | "icon" | "color">;

const EXPENSE = [
  ["Mercado", "shopping-cart"], ["Restaurantes", "restaurant"], ["Transporte", "directions-bus"], ["Vivienda", "home"],
  ["Servicios", "electric-bolt"], ["Teléfono e internet", "phone-android"], ["Salud", "medical-services"], ["Diversión", "movie"],
  ["Compras", "shopping-bag"], ["Ropa", "checkroom"], ["Hogar", "chair"], ["Educación", "school"],
  ["Carro", "directions-car"], ["Moto", "two-wheeler"], ["Gasolina", "local-gas-station"], ["Parqueadero", "local-parking"],
  ["Reparaciones", "construction"], ["Belleza", "content-cut"], ["Deporte", "fitness-center"], ["Mascotas", "pets"],
  ["Hijos", "child-care"], ["Viajes", "flight"], ["Regalos", "card-giftcard"], ["Donaciones", "volunteer-activism"],
  ["Café y snacks", "local-cafe"], ["Licor", "local-bar"], ["Cigarrillos", "smoking-rooms"], ["Lotería", "casino"],
  ["Tecnología", "computer"], ["Suscripciones", "subscriptions"], ["Deudas", "credit-card"], ["Seguridad social", "health-and-safety"],
  ["Impuestos", "account-balance"], ["Otros", "category"],
] as const;

const INCOME = [
  ["Salario", "work"], ["Honorarios", "badge"], ["Ventas", "storefront"], ["Arriendos", "home-work"],
  ["Inversiones", "trending-up"], ["Regalos", "card-giftcard"], ["Reembolsos", "undo"], ["Otros", "attach-money"],
] as const;

const build = (type: SpaceCategoryType, items: readonly (readonly [string, string])[]): SuggestedCategory[] =>
  items.map(([name, icon], index) => ({ name, type, icon, color: appearanceSwatches[index % appearanceSwatches.length][1] }));

const SUGGESTED = { expense: build("expense", EXPENSE), income: build("income", INCOME) };

export const normalizeCategoryName = (name: string) =>
  name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");

/** Suggestions the space does not have yet. One the user archived is not offered again. */
export const suggestedCategoriesFor = (type: SpaceCategoryType, existing: SpaceCategory[]): SuggestedCategory[] => {
  const taken = new Set(existing.filter((item) => item.type === type).map((item) => normalizeCategoryName(item.name)));
  return SUGGESTED[type].filter((item) => !taken.has(normalizeCategoryName(item.name)));
};
