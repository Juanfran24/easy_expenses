import React from "react";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import { AuthProvider } from "./AuthContext/AuthProvider";

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  return <ThemeProvider><AuthProvider>{children}</AuthProvider></ThemeProvider>;
};
