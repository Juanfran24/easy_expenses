import { auth } from "../database";
import { User } from "firebase/auth";

export const requireAuthUser = (): User => {
  const user = auth.currentUser;
  if (!user) throw new Error("Usuario no autenticado");
  return user;
};

// Firestore rechaza `undefined` en escrituras. Se aplica DESPUÉS de resolver
// los `?? null` de negocio (endDate, dayOfMonth, paidDate) — no los reemplaza:
// omitir una clave preserva el valor existente en Firestore; null lo limpia.
export const stripUndefined = <T extends object>(obj: T): T =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as T;
