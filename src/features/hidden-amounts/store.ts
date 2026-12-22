import { create } from "zustand";
import { formatMoney, maskMoney } from "@/src/domain/money";

// Undefined until the choice kept on this phone has been read.
export const useHiddenAmounts = create<{ hidden: boolean | undefined }>(() => ({ hidden: undefined }));

/** Hidden while unknown, so that no amount shows for a moment when the app opens. */
export const useAmountsHidden = () => useHiddenAmounts(({ hidden }) => hidden ?? true);

/**
 * Formatter for an amount on screen. Use `formatMoney` only where the person needs
 * the real one to decide: fields, confirmations and Por revisar.
 */
export const useMoneyFormat = () => useAmountsHidden() ? maskMoney : formatMoney;

/** Applies at once in the whole app; `startHiddenAmounts` stores it. */
export const setAmountsHidden = (hidden: boolean) => useHiddenAmounts.setState({ hidden });
