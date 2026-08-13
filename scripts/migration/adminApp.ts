// S-05.1: única pieza del repo que usa Firebase Admin SDK. Vive fuera de
// `src/` a propósito — Admin SDK usa APIs de Node (fs, net, gRPC) que no
// existen en Hermes/React Native, así que Metro no debe llegar nunca a
// importarlo. Nada bajo `src/` importa este archivo.
//
// firebase-admin v12+ expone una API modular (igual que el SDK cliente
// desde v9): `initializeApp`/`applicationDefault` vienen de
// "firebase-admin/app", no de un namespace `admin.*` por defecto.
import { App, applicationDefault, initializeApp } from "firebase-admin/app";

let app: App | undefined;

// Modo emulador: `FIRESTORE_EMULATOR_HOST` ya viene inyectado por
// `firebase emulators:exec` (npm run test:migration) o por quien lo
// exporte a mano contra `npm run emulators`. En ese modo no se necesita
// ninguna credencial real: el Admin SDK enruta al emulador y nunca llega a
// pedir un token de producción.
//
// Fuera del emulador (staging o producción) se exige
// `GOOGLE_APPLICATION_CREDENTIALS` apuntando al JSON de un service account
// (nunca versionado, ver docs/ENTORNOS.md §6). Ese archivo es lo único que
// permite leer todas las colecciones legado de todos los usuarios sin
// depender de que el cliente esté autenticado como cada uno de ellos.
export const getAdminApp = (): App => {
  if (app) return app;

  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  const projectId = isEmulator
    ? process.env.GCLOUD_PROJECT ?? "easy-expenses-migration-test"
    : process.env.MIGRATION_PROJECT_ID ?? process.env.EXPO_PUBLIC_PROJECT_ID;

  if (!projectId) {
    throw new Error(
      "Falta el proyecto destino: define MIGRATION_PROJECT_ID (o EXPO_PUBLIC_PROJECT_ID) " +
        "para apuntar a staging/producción, o FIRESTORE_EMULATOR_HOST para el emulador."
    );
  }

  if (!isEmulator && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error(
      "Falta GOOGLE_APPLICATION_CREDENTIALS: exporta la ruta al JSON del service account " +
        "antes de correr esto fuera del emulador (docs/ENTORNOS.md §6)."
    );
  }

  app = initializeApp(
    isEmulator ? { projectId } : { projectId, credential: applicationDefault() }
  );
  return app;
};
