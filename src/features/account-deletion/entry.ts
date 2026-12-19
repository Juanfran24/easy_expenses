import { createContext, useContext } from "react";

export const AccountDeletionEntry = createContext<(mode?: "request" | "status") => void>(() => {});

export function useOpenAccountDeletion() {
  return useContext(AccountDeletionEntry);
}
