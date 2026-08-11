// `@expo/metro-runtime` debe ser el primer import para que Fast Refresh
// funcione en web (mismo requisito que documentaba `expo-router/entry`,
// retirado en S-01.5 al no ser ya compatible con imports directos de
// `@react-navigation/*` bajo Expo SDK 56 — ver ADR-0001).
import "@expo/metro-runtime";
import { registerRootComponent } from "expo";
import App from "./src/app";

registerRootComponent(App);
