// `@expo/metro-runtime` debe ser el primer import para que Fast Refresh
// funcione en web (mismo requisito que documentaba `expo-router/entry`,
// retirado en S-01.5 al no ser ya compatible con imports directos de
// `@react-navigation/*` bajo Expo SDK 56 — ver ADR-0001).
import "@expo/metro-runtime";
import { registerRootComponent } from "expo";
import * as SplashScreen from "expo-splash-screen";
import React from "react";
import { AppRegistry, Platform } from "react-native";
import { BANK_ALERT_TASK } from "./modules/bank-alerts";
import { handleBankAlert } from "./src/features/bank-alerts/detection/task";

// Before React mounts, so a fast native launch cannot auto-hide between frames.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Required on the first render, not imported: a bank alert with the app closed runs
// this file too, and must not load the app or Firebase, which connects on import.
function Root(props) {
  const App = require("./src/app").default;
  return React.createElement(App, props);
}

// At module scope: with the app closed Android loads this file without mounting React.
if (Platform.OS === "android") {
  AppRegistry.registerHeadlessTask(BANK_ALERT_TASK, () => handleBankAlert);
}

registerRootComponent(Root);
