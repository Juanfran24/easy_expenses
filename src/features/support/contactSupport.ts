import Constants from "expo-constants";
import { Linking, Platform } from "react-native";
import { AppDialog } from "@/src/components/AppDialog";
import { APP_NAME } from "@/src/config/brand";

export const supportEmail = "easyexpenses.soporte@gmail.com";

const subjects = { help: `Ayuda con ${APP_NAME}`, report: `Reportar un problema en ${APP_NAME}` };

// The draft carries only the versions: what happened, and to whom, is for the person to write.
export async function contactSupport(reason: keyof typeof subjects) {
  const system = Platform.OS === "android" ? `Android ${Platform.constants.Release}` : `${Platform.OS} ${Platform.Version}`;
  const body = `\r\n\r\n\r\n${APP_NAME} ${Constants.expoConfig?.version ?? "sin versión"}\r\n${system}`;
  try {
    await Linking.openURL(`mailto:${supportEmail}?subject=${encodeURIComponent(subjects[reason])}&body=${encodeURIComponent(body)}`);
  } catch {
    AppDialog.alert("No pudimos abrir tu correo", `Escríbenos a ${supportEmail} desde donde prefieras.`);
  }
}
