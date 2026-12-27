import AsyncStorage from "@react-native-async-storage/async-storage";
import { useHiddenAmounts } from "./store";

// Belongs to the phone, not to an account: it says nothing about the person.
const STORAGE_KEY = "easy-expenses:hidden-amounts";

/**
 * Reads the choice kept on this phone and stores every later one. If it cannot be
 * read, amounts stay hidden until the person shows them; if it cannot be stored, it
 * lasts until the app restarts. Returns how to stop.
 */
export function startHiddenAmounts(): () => void {
  let known: boolean | undefined;
  // One at a time, so that quick taps end with the last one stored.
  let saving: Promise<unknown> = Promise.resolve();
  const stop = useHiddenAmounts.subscribe(({ hidden }) => {
    if (hidden === undefined || hidden === known) return;
    known = hidden;
    saving = saving.then(() => AsyncStorage.setItem(STORAGE_KEY, String(hidden))).catch(() => undefined);
  });
  AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
    // A tap made meanwhile wins.
    if (useHiddenAmounts.getState().hidden !== undefined) return;
    known = stored === "true";
    useHiddenAmounts.setState({ hidden: known });
  }).catch(() => undefined);
  return stop;
}
