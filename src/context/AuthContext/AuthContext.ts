import { createContext } from "react";
import { User } from "firebase/auth";

export type WorkspaceStatus = "loading" | "ready" | "error" | "legacy";

interface AuthContextType {
  isLoading: boolean;
  workspaceStatus: WorkspaceStatus;
  retryWorkspace: () => void;
  privacyConsent?: { user: User; needsAuthorization: boolean; busy: boolean; error?: string; retry: () => Promise<void> };
  user: User | null;
  error: string | null;
  unverifiedEmail: string | null;
  handleLogin: (email: string, password: string) => Promise<void>;
  handleRegister: (
    email: string,
    password: string,
    username: string,
    noticeVersion: string
  ) => Promise<void>;
  handleLogout: () => Promise<void>;
  handleGoogleLogin: (forceAccountPicker: boolean, noticeVersion: string) => Promise<void>;
  handleResetPassword: (email: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
  isLoading: false,
  workspaceStatus: "loading",
  retryWorkspace: () => {},
  user: null,
  error: null,
  unverifiedEmail: null,
  handleLogin: async () => {},
  handleRegister: async () => {},
  handleLogout: async () => {},
  handleGoogleLogin: async () => {},
  handleResetPassword: async () => {},
});
