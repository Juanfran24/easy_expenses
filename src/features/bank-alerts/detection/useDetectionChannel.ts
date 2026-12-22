import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { auth } from "@/src/database";
import { recordBankAlertConsent } from "@/src/features/privacy-consent/repository";
import { useActiveSpace } from "@/src/features/spaces";
import { isChannelEnabled, setChannelEnabled, type BankAlertChannel } from "../../../../modules/bank-alerts";
import { detectedDraftsChanged, isDraftSettled } from "../drafts/draftEvents";
import { clearDetectedDrafts, readDetectedDrafts } from "../drafts/draftStore";
import { syncPendingNotice } from "../notification";
import { CHANNEL_ACCESS, CHANNELS, hasAccess, stopChannelsWithoutAccess } from "./access";
import { disableChannel, enableChannel, readDetection } from "./settings";

const CONSENT_FAILED = "No pudimos registrar tu autorización. Revisa tu conexión e inténtalo de nuevo.";
const ENABLE_FAILED = "No pudimos activar la detección en este teléfono. Inténtalo de nuevo.";
const ACCESS_FAILED: Record<BankAlertChannel, string> = {
  push: "No pudimos abrir Ajustes. Busca Easy Expenses en el acceso a notificaciones de Android.",
  sms: "No pudimos pedir el permiso de SMS. Actívalo en Ajustes de Android, en los permisos de Easy Expenses.",
};
const DISABLE_FAILED = "No pudimos desactivar la detección. Inténtalo de nuevo.";
const WITHDRAW_FAILED = "La detección se detuvo, pero no pudimos borrar tu autorización de este teléfono.";
const DRAFTS_FAILED = "La detección se detuvo, pero no pudimos borrar las alertas pendientes. Puedes descartarlas en Por revisar.";

/** "on" only while it really captures: consent, native capture and Android access. */
export type ChannelStatus = "loading" | "on" | "off" | "missingAccess";

type Scope = { uid: string; spaceId: string; timezone: string };

const failWith = (message: string) => () => { throw new Error(message); };

async function readStatus(channel: BankAlertChannel, uid: string): Promise<ChannelStatus> {
  await stopChannelsWithoutAccess();
  let detection;
  try {
    detection = await readDetection().catch(readDetection);
  } catch {
    // Shown as off, so it must not capture either.
    try {
      setChannelEnabled(channel, false);
    } catch {
      // Already off for this process.
    }
    return "off";
  }
  if (detection?.uid !== uid || !detection.channels[channel]) return "off";
  if (!await hasAccess(channel)) return "missingAccess";
  return isChannelEnabled(channel) ? "on" : "off";
}

const isLastChannelOn = (channel: BankAlertChannel) =>
  !CHANNELS.some((other) => other !== channel && isChannelEnabled(other));

/** Status and actions of one detection channel for the signed-in person. */
export function useDetectionChannel(channel: BankAlertChannel) {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const uid = user?.uid;
  const space = activeSpace?.space;
  const spaceId = space?.type === "personal" && space.baseCurrency === "COP" ? space.id : undefined;
  const timezone = space?.timezone;

  const [shown, setShown] = useState<{ uid: string; status: ChannelStatus }>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const reading = useRef(0);
  // The person was sent to grant the access: finish the activation once it is
  // there. Not stored: after a restart, or if the access comes back on its own,
  // the person turns the channel on again.
  const awaitingAccess = useRef(false);

  // What is on screen now, for the checks after each await; empty once unmounted.
  const latest = useRef<{ uid?: string; scope?: Scope }>({});
  useEffect(() => {
    latest.current = { uid, scope: uid && spaceId && timezone ? { uid, spaceId, timezone } : undefined };
    return () => { latest.current = {}; };
  }, [uid, spaceId, timezone]);

  const isSession = (expected: string) => latest.current.uid === expected && auth.currentUser?.uid === expected;
  const isCurrent = (scope: Scope) => isSession(scope.uid) && latest.current.scope?.spaceId === scope.spaceId;

  const refresh = useCallback(async () => {
    const session = latest.current.uid;
    if (!session) return;
    const turn = ++reading.current;
    const status = await readStatus(channel, session);
    if (turn === reading.current && latest.current.uid === session) setShown({ uid: session, status });
  }, [channel]);

  // One action at a time. Every one ends by showing the real status.
  const run = async (action: (session: string) => Promise<void>) => {
    const session = latest.current.uid;
    if (!session || working.current) return;
    working.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action(session);
    } catch (failure) {
      if (isSession(session)) setError((failure as Error).message);
    } finally {
      await refresh();
      working.current = false;
      setBusy(false);
    }
  };

  const finishActivation = async () => {
    if (!await hasAccess(channel)) return;
    const detection = await readDetection().catch(failWith(ENABLE_FAILED));
    const scope = latest.current.scope;
    if (!scope || !isCurrent(scope)) return;
    awaitingAccess.current = false;
    const consent = detection?.uid === scope.uid ? detection.channels[channel] : undefined;
    // Same consent, so it keeps the date on which it was given.
    if (consent) await enableChannel(scope, channel, consent.acceptedAt).catch(failWith(ENABLE_FAILED));
  };

  const obtainAccess = async (how: "request" | "openSettings") => {
    awaitingAccess.current = true;
    await CHANNEL_ACCESS[channel][how]().catch(failWith(ACCESS_FAILED[channel]));
    await finishActivation();
  };

  /** Call it only after the disclosure was accepted. Resolves to whether the consent was stored. */
  const activate = async (): Promise<boolean> => {
    let accepted = false;
    await run(async () => {
      const scope = latest.current.scope;
      if (!scope || !isCurrent(scope)) return;
      await recordBankAlertConsent(channel, scope.uid).catch(failWith(CONSENT_FAILED));
      if (!isCurrent(scope)) return;
      await enableChannel(scope, channel).catch(failWith(ENABLE_FAILED));
      accepted = true;
      // Off again until the access is granted, before anything can arrive.
      await stopChannelsWithoutAccess();
      if (!await hasAccess(channel) && isCurrent(scope)) await obtainAccess("request");
    });
    return accepted;
  };

  /** From "missingAccess": the consent is already given. */
  const openAccessSettings = () => run(async () => {
    if (latest.current.scope) await obtainAccess("openSettings");
  });

  /** Whether turning it off deletes alerts nobody reviewed. True if they cannot be read. */
  const wouldDeleteDrafts = async (): Promise<boolean> => {
    if (!isLastChannelOn(channel)) return false;
    try {
      const detection = await readDetection();
      if (!detection) return false;
      const drafts = await readDetectedDrafts(detection.uid, detection.spaceId);
      return drafts.some(({ id }) => !isDraftSettled(id));
    } catch {
      return true;
    }
  };

  const deactivate = () => run(async (session) => {
    awaitingAccess.current = false;
    let withdrawn = true;
    await disableChannel(channel).catch(() => { withdrawn = false; });
    if (isChannelEnabled(channel)) throw new Error(DISABLE_FAILED);
    // After a change of account, its own cleanup takes care of the drafts.
    if (isLastChannelOn(channel) && auth.currentUser?.uid === session) {
      try {
        await clearDetectedDrafts({ exceptUid: undefined }).catch(failWith(DRAFTS_FAILED));
      } finally {
        detectedDraftsChanged();
      }
      await syncPendingNotice(undefined, undefined).catch(() => undefined);
    }
    if (!withdrawn) throw new Error(WITHDRAW_FAILED);
  });

  const onForeground = useRef<() => void>(() => undefined);
  useEffect(() => {
    onForeground.current = () => void (awaitingAccess.current && !working.current ? run(finishActivation) : refresh());
  });

  useEffect(() => {
    awaitingAccess.current = false;
    setError(undefined);
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") onForeground.current();
    });
    return () => subscription.remove();
  }, [uid, refresh]);

  const status: ChannelStatus = shown && shown.uid === uid ? shown.status : "loading";
  return {
    status, error, busy, canActivate: !!uid && !!spaceId,
    activate, openAccessSettings, wouldDeleteDrafts, deactivate,
  };
}
