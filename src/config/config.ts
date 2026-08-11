import Constants from "expo-constants";

export const API_KEY =
  process.env.EXPO_PUBLIC_API_KEY ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_API_KEY;
export const AUTH_DOMAIN =
  process.env.EXPO_PUBLIC_AUTH_DOMAIN ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_AUTH_DOMAIN;
export const PROJECT_ID =
  process.env.EXPO_PUBLIC_PROJECT_ID ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_PROJECT_ID;
export const STORAGE_BUCKET =
  process.env.EXPO_PUBLIC_STORAGE_BUCKET ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_STORAGE_BUCKET;
export const MESSAGING_SENDER_ID =
  process.env.EXPO_PUBLIC_MESSAGING_SENDER_ID ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_MESSAGING_SENDER_ID;
export const APP_ID =
  process.env.EXPO_PUBLIC_APP_ID ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_APP_ID;

// S-03.1: apagado por defecto — solo se enciende con .env local apuntando al
// Firebase Emulator Suite (docs/ENTORNOS.md §5). Nunca debe estar en "true"
// en un build de producción.
export const USE_FIREBASE_EMULATOR =
  (process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR ||
    Constants.expoConfig?.extra?.EXPO_PUBLIC_USE_FIREBASE_EMULATOR) === "true";
export const FIREBASE_EMULATOR_HOST =
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST ||
  "localhost";
