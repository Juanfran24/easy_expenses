import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { BILL_REMINDER_CHANNEL_ID } from "./billReminderContent";

/** Configuración mínima requerida una vez al iniciar para mostrar notificaciones en primer plano; S-07.4 programará las alertas. */
export const configureNotificationHandler = () => {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS !== "android") return;
  // Without its own channel, Android lists the reminders under «Miscellaneous».
  void Notifications.setNotificationChannelAsync(BILL_REMINDER_CHANNEL_ID, {
    name: "Recordatorios de pagos",
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: true,
  }).catch((error) => console.error("No se pudo crear el canal de recordatorios:", error));
};
