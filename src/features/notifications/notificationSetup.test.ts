import * as Notifications from "expo-notifications";
import { configureNotificationHandler } from "./notificationSetup";

jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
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
});
