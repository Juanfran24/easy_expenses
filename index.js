// `@expo/metro-runtime` debe ser el primer import para que Fast Refresh
// funcione en web (mismo requisito que documentaba `expo-router/entry`,
// retirado en S-01.5 al no ser ya compatible con imports directos de
// `@react-navigation/*` bajo Expo SDK 56 — ver ADR-0001).
import "@expo/metro-runtime";
import { registerRootComponent } from "expo";
import { AppRegistry, Platform } from "react-native";
import { BANK_ALERT_TASK } from "./modules/bank-alerts";
import App from "./src/app";
import { handleBankAlert } from "./src/features/bank-alerts/detection/task";

// At module scope: with the app closed Android loads this file without mounting React.
if (Platform.OS === "android") {
  AppRegistry.registerHeadlessTask(BANK_ALERT_TASK, () => handleBankAlert);
}

registerRootComponent(App);
