import { Category } from "../../models/Category";

// Movidas desde store/index.ts (S-04.2): las categorías por defecto no son
// estado de UI, son un dato de dominio que `useCategories` combina con lo
// que el usuario ya tiene en Firestore. El id sintético "default-Tipo-Nombre"
// (ver utils/index.ts#isDefaultCategory) se materializa en S-05.2, no aquí.
export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: "default-Ingreso-Salario",
    name: "Salario",
    type: "Ingreso",
    icon: "work",
    color: "#37CAA0",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Inversiones",
    name: "Inversiones",
    type: "Ingreso",
    icon: "trending-up",
    color: "#7667F9",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Regalo",
    name: "Regalo",
    type: "Ingreso",
    icon: "card-giftcard",
    color: "#FD5EED",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Ingreso-Otros",
    name: "Otros",
    type: "Ingreso",
    icon: "attach-money",
    color: "#FDA23B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Alimentación",
    name: "Alimentación",
    type: "Gasto",
    icon: "restaurant",
    color: "#FD523B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Transporte",
    name: "Transporte",
    type: "Gasto",
    icon: "directions-car",
    color: "#3BC3FD",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Servicios",
    name: "Servicios",
    type: "Gasto",
    icon: "electric-bolt",
    color: "#FD5EED",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Entretenimiento",
    name: "Entretenimiento",
    type: "Gasto",
    icon: "movie",
    color: "#7667F9",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Salud",
    name: "Salud",
    type: "Gasto",
    icon: "medical-services",
    color: "#FDA23B",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Educación",
    name: "Educación",
    type: "Gasto",
    icon: "school",
    color: "#37CAA0",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "default-Gasto-Otros",
    name: "Otros",
    type: "Gasto",
    icon: "category",
    color: "#3BC3FD",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Solo se agregan las categorías por defecto que el usuario no tenga ya
// creadas (mismo nombre+tipo); las categorías reales del usuario siempre se
// conservan con su id verdadero de Firestore.
export const mergeWithDefaultCategories = (
  userCategories: Category[]
): Category[] => {
  const missingDefaults = DEFAULT_CATEGORIES.filter(
    (defCat) =>
      !userCategories.some(
        (userCat) =>
          userCat.name === defCat.name && userCat.type === defCat.type
      )
  );

  return [...missingDefaults, ...userCategories];
};
