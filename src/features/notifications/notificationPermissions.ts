import * as Notifications from "expo-notifications";

export type NotificationPermissionStatus = "granted" | "denied" | "undetermined";

export interface NotificationPermissionState {
  status: NotificationPermissionStatus;
  canAskAgain: boolean;
}

const toState = (
  response: Notifications.NotificationPermissionsStatus
): NotificationPermissionState => ({
  status: response.status,
  canAskAgain: response.canAskAgain,
});

export const getNotificationPermissionState = async (): Promise<NotificationPermissionState> =>
  toState(await Notifications.getPermissionsAsync());

export const requestNotificationPermission = async (): Promise<NotificationPermissionState> =>
  toState(await Notifications.requestPermissionsAsync());
