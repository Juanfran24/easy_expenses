import * as Notifications from "expo-notifications";
import {
  getNotificationPermissionState,
  requestNotificationPermission,
} from "./notificationPermissions";

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));

const mockedGetPermissions = Notifications.getPermissionsAsync as jest.Mock;
const mockedRequestPermissions = Notifications.requestPermissionsAsync as jest.Mock;

const permissionResponse = (
  status: "granted" | "denied" | "undetermined",
  canAskAgain: boolean
) => ({
  status,
  granted: status === "granted",
  canAskAgain,
  expires: "never",
});

describe("notificationPermissions", () => {
  it.each(["granted", "denied", "undetermined"] as const)(
    "getNotificationPermissionState mapea %s y conserva canAskAgain",
    async (status) => {
      const canAskAgain = status !== "denied";
      mockedGetPermissions.mockResolvedValueOnce(permissionResponse(status, canAskAgain));

      await expect(getNotificationPermissionState()).resolves.toEqual({ status, canAskAgain });
    }
  );

  it.each(["granted", "denied", "undetermined"] as const)(
    "requestNotificationPermission mapea %s y conserva canAskAgain",
    async (status) => {
      const canAskAgain = status === "undetermined";
      mockedRequestPermissions.mockResolvedValueOnce(permissionResponse(status, canAskAgain));

      await expect(requestNotificationPermission()).resolves.toEqual({ status, canAskAgain });
    }
  );
});
