import { initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import {
  connectAuthEmulator,
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  API_KEY,
  APP_ID,
  AUTH_DOMAIN,
  FIREBASE_EMULATOR_HOST,
  MESSAGING_SENDER_ID,
  PROJECT_ID,
  STORAGE_BUCKET,
  USE_FIREBASE_EMULATOR,
} from "../config/config";

export const firebaseConfig = {
  apiKey: API_KEY,
  authDomain: AUTH_DOMAIN,
  projectId: PROJECT_ID,
  storageBucket: STORAGE_BUCKET,
  messagingSenderId: MESSAGING_SENDER_ID,
  appId: APP_ID,
};

const app = initializeApp(firebaseConfig);
// Initialize Auth with AsyncStorage persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const database = getFirestore(app);

// S-03.1: solo se conecta al emulador si el .env local lo pide explícitamente
// (ver docs/ENTORNOS.md §5). Sin esta variable, la app sigue hablando con el
// proyecto real configurado arriba, igual que antes de esta sesión.
if (USE_FIREBASE_EMULATOR) {
  connectAuthEmulator(auth, `http://${FIREBASE_EMULATOR_HOST}:9099`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(database, FIREBASE_EMULATOR_HOST, 8080);
}
