import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { configureNotificationHandler } from "./notificationSetup";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  AndroidImportance: { HIGH: 4 },
}));

describe("configureNotificationHandler", () => {
  it("configura una vez el comportamiento exacto para notificaciones en primer plano", async () => {
    configureNotificationHandler();

    expect(Notifications.setNotificationHandler).toHaveBeenCalledTimes(1);
    const handler = (Notifications.setNotificationHandler as jest.Mock).mock.calls[0][0];
    await expect(handler.handleNotification()).resolves.toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
  });

  it("da a los recordatorios un canal con nombre en español", () => {
    const os = jest.replaceProperty(Platform, "OS", "android");
    configureNotificationHandler();
    os.restore();

    expect(Notifications.setNotificationChannelAsync).toHaveBeenLastCalledWith(
      "bill-reminders", expect.objectContaining({ name: "Recordatorios de pagos" }),
    );
  });
});
