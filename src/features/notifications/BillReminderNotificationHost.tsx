import { useCallback, useContext, useEffect, useLayoutEffect, useState } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { CommonActions, NavigationContainerRefContext, type NavigatorScreenParams } from "@react-navigation/native";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useActiveSpace } from "@/src/features/spaces";
import type { BottomTabParamList } from "@/src/navigation/bottomTab";

type BillReminder = { spaceId: string; uid: unknown };

// Solo el toque normal de un recordatorio de pago; cualquier otra respuesta es de otro.
function tappedBillReminder(response: Notifications.NotificationResponse): BillReminder | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const data = response.notification.request.content.data;
  if (typeof data?.personalBillSpace === "string") {
    return { spaceId: data.personalBillSpace, uid: data.personalBillUser };
  }
  return typeof data?.householdBillSpace === "string"
    ? { spaceId: data.householdBillSpace, uid: data.householdBillUser }
    : null;
}

// Fuera del componente para que volver a montarlo no repita ni pierda un toque
// (mismo criterio que BankAlertNotificationHost).
const takenResponses = new Set<string>();
let queuedResponse: Notifications.NotificationResponse | undefined;
let queuedUid: string | undefined;
// Espacio que abre cada navegación pedida, según el objeto de parámetros que viaja en ella.
const requestedSpaces = new WeakMap<object, string>();

// Al tocar un recordatorio de pago abre Plan en Pagos, en el espacio del recordatorio.
export function BillReminderNotificationHost() {
  if (Platform.OS === "web") return null;
  return <Host />;
}

function Host() {
  const { user, workspaceStatus } = useAuth();
  const uid = user?.uid;
  const { activeSpace, spaces, switchSpace } = useActiveSpace();
  const navigation = useContext(NavigationContainerRefContext);
  const [navigationRevision, setNavigationRevision] = useState(0);
  const [pending, setPendingState] = useState(queuedResponse);
  const setPending = useCallback((response: Notifications.NotificationResponse | undefined) => {
    queuedResponse = response;
    queuedUid = undefined;
    setPendingState(response);
  }, []);

  useLayoutEffect(() => {
    const take = (response: Notifications.NotificationResponse | null) => {
      if (!response || !tappedBillReminder(response)) return;
      const key = `${response.notification.request.identifier}:${response.notification.date}`;
      if (takenResponses.has(key)) return;
      takenResponses.add(key);
      Notifications.clearLastNotificationResponse();
      setPending(response);
    };
    take(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(take);
    return () => subscription.remove();
  }, [setPending]);

  // Cambia de espacio solo cuando la navegación pedida ya llegó: un formulario con
  // cambios sin guardar puede retenerla, y perdería su espacio si la persona se queda.
  const switchOnArrival = useCallback(() => {
    const params = navigation?.getRootState()?.routes.at(-1)?.params as { params?: object } | undefined;
    const spaceId = params?.params && requestedSpaces.get(params.params);
    if (!params?.params || !spaceId) return;
    requestedSpaces.delete(params.params);
    if (spaces.some(({ space }) => space.id === spaceId)) switchSpace(spaceId);
  }, [navigation, spaces, switchSpace]);
  useEffect(() => navigation?.addListener("state", switchOnArrival), [navigation, switchOnArrival]);

  useEffect(() => {
    if (!pending) return;
    const reminder = tappedBillReminder(pending);
    const sessionChanged = queuedUid !== undefined && queuedUid !== uid;
    if (!reminder || !uid || sessionChanged || workspaceStatus === "legacy") {
      setPending(undefined);
      return;
    }
    queuedUid = uid;
    // Tras un error, su pantalla ofrece reintentar y el toque aún puede abrirse.
    if (workspaceStatus !== "ready" || !activeSpace) return;
    // Los de versiones anteriores no dicen de quién son: valen si el espacio es de la persona.
    const own = reminder.uid === undefined
      ? spaces.some(({ space }) => space.id === reminder.spaceId)
      : reminder.uid === uid;
    if (!own) {
      setPending(undefined);
      return;
    }
    // En frío las pestañas se montan después: se reintenta cuando cambia la navegación.
    if (!navigation?.isReady() || !navigation.getRootState()?.routeNames.includes("Home")) {
      return navigation?.addListener("state", () => setNavigationRevision((value) => value + 1));
    }
    setPending(undefined);
    const bills = { section: "bills" } as const;
    requestedSpaces.set(bills, reminder.spaceId);
    const home: NavigatorScreenParams<BottomTabParamList> = { screen: "Plan", params: bills };
    // `pop` vuelve a las pestañas existentes y pasa por el aviso de cambios sin guardar.
    navigation.dispatch(CommonActions.navigate("Home", home, { pop: true }));
    switchOnArrival();
  }, [pending, uid, workspaceStatus, activeSpace, spaces, navigation, navigationRevision, setPending, switchOnArrival]);

  return null;
}
