import * as Notifications from "expo-notifications";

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
};
