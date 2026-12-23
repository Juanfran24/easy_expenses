import { APP_NAME } from "@/src/config/brand";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { auth } from "@/src/database";
import { recordBankAlertConsent } from "@/src/features/privacy-consent/repository";
import { useActiveSpace } from "@/src/features/spaces";
import {
  enabledPushSources, installedPushSources, isChannelEnabled, setChannelEnabled, type BankAlertChannel,
} from "../../../../modules/bank-alerts";
import { detectedDraftsChanged, isDraftSettled } from "../drafts/draftEvents";
import { clearDetectedDrafts, readDetectedDrafts } from "../drafts/draftStore";
import { syncPendingNotice } from "../notification";
import { CHANNEL_ACCESS, CHANNELS, completeActivations, hasAccess, stopChannelsWithoutAccess } from "./access";
import { BANKS, type Bank } from "./banks";
import { disableChannel, enableChannel, holdForAccess, readDetection, setBankChosen, type Detection } from "./settings";

const CONSENT_FAILED = "No pudimos registrar tu autorización. Revisa tu conexión e inténtalo de nuevo.";
const ENABLE_FAILED = "No pudimos activar la detección en este teléfono. Inténtalo de nuevo.";
const ACCESS_FAILED: Record<BankAlertChannel, string> = {
  push: `No pudimos abrir Ajustes. Busca ${APP_NAME} en el acceso a notificaciones de Android.`,
  sms: `No pudimos pedir el permiso de SMS. Actívalo en Ajustes de Android, en los permisos de ${APP_NAME}.`,
};
const DISABLE_FAILED = "No pudimos desactivar la detección. Inténtalo de nuevo.";
const BANKS_UNREADABLE = "No pudimos consultar tus bancos. Inténtalo de nuevo.";
const BANK_FAILED = "No pudimos guardar el cambio en tus bancos. Inténtalo de nuevo.";
const WITHDRAW_FAILED = "La detección se detuvo, pero no pudimos borrar todos sus datos de este teléfono.";
const DRAFTS_FAILED = "La detección se detuvo, pero no pudimos borrar las alertas pendientes. Puedes descartarlas en Por revisar.";

/** "on" only while it really captures: consent, native capture and Android access. */
export type ChannelStatus = "loading" | "on" | "off" | "missingAccess";

/** The installed banks, and the packages chosen, installed or not. Both empty if `unreadable`. */
type Banks = { installed: Bank[]; chosen: string[]; unreadable?: boolean };
const NO_BANKS: Banks = { installed: [], chosen: [] };

function readBanks(channel: BankAlertChannel): Banks {
  if (channel !== "push") return NO_BANKS;
  const installed = installedPushSources();
  return { installed: BANKS.filter(({ packageName }) => installed.includes(packageName)), chosen: enabledPushSources() };
}

function readBanksToShow(channel: BankAlertChannel): Banks {
  try {
    return readBanks(channel);
  } catch {
    return { ...NO_BANKS, unreadable: true };
  }
}

type Scope = { uid: string; spaceId: string; timezone: string };

const failWith = (message: string) => () => { throw new Error(message); };

const consentOf = (detection: Detection | null, uid: string, channel: BankAlertChannel) =>
  detection?.uid === uid ? detection.channels[channel] ?? detection.awaitingAccess?.[channel] : undefined;

async function readStatus(channel: BankAlertChannel, uid: string): Promise<ChannelStatus> {
  try {
    const detection = await readDetection().catch(readDetection);
    if (!consentOf(detection, uid, channel)) return "off";
    if (!await hasAccess(channel)) return "missingAccess";
    return isChannelEnabled(channel) ? "on" : "off";
  } catch {
    // Shown as off, so it must not capture either.
    try {
      setChannelEnabled(channel, false);
    } catch {
      // Already off for this process.
    }
    return "off";
  }
}

// If it cannot be read, it may still be capturing.
function mayCapture(channel: BankAlertChannel): boolean {
  try {
    return isChannelEnabled(channel);
  } catch {
    return true;
  }
}

const isLastChannelOn = (channel: BankAlertChannel) =>
  !CHANNELS.some((other) => other !== channel && mayCapture(other));

/** Status and actions of one detection channel for the signed-in person. */
export function useDetectionChannel(channel: BankAlertChannel) {
  const { user } = useAuth();
  const { activeSpace } = useActiveSpace();
  const uid = user?.uid;
  const space = activeSpace?.space;
  const spaceId = space?.type === "personal" && space.baseCurrency === "COP" ? space.id : undefined;
  const timezone = space?.timezone;

  const [shown, setShown] = useState<{ uid: string; status: ChannelStatus; banks: Banks }>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const reading = useRef(0);
  const lastStatus = useRef<ChannelStatus>("loading");
  // Set only while the server is answering: later it is too late to cancel.
  const cancelRequest = useRef<() => void>(undefined);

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
    await stopChannelsWithoutAccess();
    let failed = false;
    await completeActivations(session, [channel]).catch(() => { failed = true; });
    const status = await readStatus(channel, session);
    if (turn !== reading.current || latest.current.uid !== session) return;
    setShown({ uid: session, status, banks: readBanksToShow(channel) });
    // Solved. A failure to turn it off is kept: there it was on already.
    if (status === "on" && lastStatus.current !== "on") setError(undefined);
    lastStatus.current = status;
    if (failed) setError(ENABLE_FAILED);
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
      try {
        await refresh();
      } finally {
        working.current = false;
        setBusy(false);
      }
    }
  };

  // If the access is granted, the refresh that ends the action completes the
  // activation; if it comes later, the next return to the app does.
  const obtainAccess = (how: "request" | "openSettings") =>
    CHANNEL_ACCESS[channel][how]().catch(failWith(ACCESS_FAILED[channel]));

  // False if the person cancelled first: what the server records later is ignored.
  const recordConsent = async (session: string): Promise<boolean> => {
    const cancelled = new Promise<boolean>((resolve) => { cancelRequest.current = () => resolve(false); });
    try {
      return await Promise.race([
        recordBankAlertConsent(channel, session).then(() => true, failWith(CONSENT_FAILED)),
        cancelled,
      ]);
    } finally {
      cancelRequest.current = undefined;
    }
  };

  /**
   * Call it only after the disclosure was accepted, for push with the banks marked
   * in it. Resolves to whether the consent was stored.
   */
  const activate = async (sources?: string[]): Promise<boolean> => {
    let accepted = false;
    if (channel === "push" && !sources?.length) return accepted;
    await run(async () => {
      const scope = latest.current.scope;
      if (!scope || !isCurrent(scope)) return;
      if (!await recordConsent(scope.uid)) return;
      const granted = await hasAccess(channel);
      if (!isCurrent(scope)) return;
      const now = Date.now();
      await (granted
        ? enableChannel(scope, channel, now, sources)
        : holdForAccess(scope, channel, now, now, sources)
      ).catch(failWith(ENABLE_FAILED));
      accepted = true;
      if (!granted && isCurrent(scope)) await obtainAccess("request");
    });
    return accepted;
  };

  const clearError = () => setError(undefined);

  /** Whether the disclosure can close: false once an accepted activation is under way. */
  const declineActivation = (): boolean => {
    if (working.current && !cancelRequest.current) return false;
    cancelRequest.current?.();
    clearError();
    // An earlier activation may still be waiting for its access. If this fails,
    // the channel is not completed in this process anyway.
    void disableChannel(channel).catch(() => undefined);
    return true;
  };

  /** From "missingAccess": the consent is already given. */
  const openAccessSettings = () => run(async () => {
    const scope = latest.current.scope;
    if (!scope) return;
    const consent = consentOf(await readDetection().catch(failWith(ENABLE_FAILED)), scope.uid, channel);
    if (!consent || !isCurrent(scope)) return;
    await holdForAccess(scope, channel, Date.now(), consent.acceptedAt).catch(failWith(ENABLE_FAILED));
    if (isCurrent(scope)) await obtainAccess("openSettings");
  });

  // Whether turning it off deletes alerts nobody reviewed. True if they cannot be read.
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

  const turnOff = async (session: string, keepDrafts: boolean) => {
    // After a change of account, its own cleanup turned the channel off.
    if (auth.currentUser?.uid !== session) return;
    let withdrawn = true;
    await disableChannel(channel).catch(() => { withdrawn = false; });
    if (mayCapture(channel)) throw new Error(DISABLE_FAILED);
    if (!keepDrafts && isLastChannelOn(channel) && auth.currentUser?.uid === session) {
      try {
        await clearDetectedDrafts({ exceptUid: undefined }).catch(failWith(DRAFTS_FAILED));
      } finally {
        detectedDraftsChanged();
      }
      await syncPendingNotice(undefined, undefined).catch(() => undefined);
    }
    if (!withdrawn) throw new Error(WITHDRAW_FAILED);
  };

  /**
   * Runs an action that resolves to true if it did nothing because the person must
   * first confirm deleting the pending alerts, and resolves to the same. If they
   * left the screen meanwhile nobody can answer: it turns off all the same and
   * keeps those alerts.
   */
  const runOrConfirm = async (action: (session: string) => Promise<boolean>): Promise<boolean> => {
    const session = latest.current.uid;
    let needsConfirmation = false;
    await run(async (current) => { needsConfirmation = await action(current); });
    // Checked after the refresh that ends the action: they may leave during it.
    if (!session || !needsConfirmation || isSession(session)) return needsConfirmation;
    await turnOff(session, true).catch(() => undefined);
    return false;
  };

  const turnOffOrAsk = async (session: string): Promise<boolean> => {
    if (await wouldDeleteDrafts()) return true;
    await turnOff(session, false);
    return false;
  };

  /** Resolves to true if it must be confirmed first. */
  const deactivate = ({ confirmed = false } = {}): Promise<boolean> => runOrConfirm(async (session) => {
    if (!confirmed) return turnOffOrAsk(session);
    await turnOff(session, false);
    return false;
  });

  /**
   * Turning off the last installed one turns off the channel, and resolves as
   * `deactivate` does. The settings queue checks that the consent is still there.
   */
  const changeBank = (packageName: string, chosen: boolean): Promise<boolean> => runOrConfirm(async (session) => {
    const { installed, chosen: current, unreadable } = readBanksToShow(channel);
    if (unreadable) throw new Error(BANKS_UNREADABLE);
    const othersLeft = installed.some((bank) => bank.packageName !== packageName && current.includes(bank.packageName));
    if (!chosen && !othersLeft) return turnOffOrAsk(session);
    await setBankChosen(session, packageName, chosen).catch(failWith(BANK_FAILED));
    return false;
  });

  /** The installed banks as they are now, for the disclosure; undefined if they cannot be read. */
  const banksToOffer = (): Bank[] | undefined => {
    const now = readBanksToShow(channel);
    setShown((current) => current && { ...current, banks: now });
    return now.unreadable ? undefined : now.installed;
  };

  useEffect(() => {
    setError(undefined);
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [uid, refresh]);

  const { status, banks }: { status: ChannelStatus; banks: Banks } =
    shown && shown.uid === uid ? shown : { status: "loading", banks: NO_BANKS };
  return {
    // The list that is missing is explained for as long as it is missing.
    status, banks, error: error ?? (banks.unreadable ? BANKS_UNREADABLE : undefined), busy, canActivate: !!uid && !!spaceId,
    banksToOffer, activate, declineActivation, clearError, openAccessSettings, deactivate, changeBank,
  };
}
