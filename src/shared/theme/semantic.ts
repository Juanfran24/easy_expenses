import { graphite, palette } from "./tokens";

export type ThemeMode = "dark" | "light";

export interface SemanticTheme {
  mode: ThemeMode;
  colors: {
    // Background surfaces (Depth hierarchy)
    surfaceBase: string;       // App main background
    surfaceCard: string;       // Cards / modals background
    surfaceElevated: string;   // Secondary buttons, chips and icon circles

    // Borders & Dividers
    borderSubtle: string;      // Thin edge of cards and grey buttons
    borderDefault: string;
    /** Edge of a field or switch: 3:1 on every surface, it is what tells the control apart. */
    borderControl: string;

    // Text & Icons
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    /** Text and icons on the emerald. */
    textInverse: string;

    // Brand & Interactive
    brandPrimary: string;

    // Financial Status
    income: string;
    /** Income in bars. */
    incomeFill: string;
    expense: string;
    /** Same red, one step deeper, for bars. Not for text. */
    expenseFill: string;
    expenseSubtle: string;
    warning: string;
    warningSubtle: string;
    transfer: string;
    transferSubtle: string;

    // Overlays & Feedback
    overlay: string;
    /** «All good» is the normal state: grey, always next to its icon and text. */
    success: string;
    danger: string;
    /** Error text: `danger` stays below 4.5:1 on elevated surfaces. */
    dangerText: string;
  };
}

export const darkTheme: SemanticTheme = {
  mode: "dark",
  colors: {
    surfaceBase: graphite.canvas,
    surfaceCard: graphite.surface,
    surfaceElevated: graphite.elevated,

    borderSubtle: graphite.line,
    borderDefault: graphite.border,
    borderControl: graphite.control,

    textPrimary: graphite.text,
    textSecondary: graphite.muted,
    textMuted: graphite.muted,
    textInverse: graphite.onAccent,

    brandPrimary: graphite.accent,

    income: graphite.text,
    incomeFill: graphite.muted,
    expense: palette.rose400,
    expenseFill: "#E8405F",
    expenseSubtle: palette.rose950,
    warning: palette.amber500,
    warningSubtle: palette.amber950,
    transfer: palette.blue500,
    transferSubtle: palette.blue950,

    overlay: "#00000099",
    success: graphite.muted,
    danger: palette.rose400,
    dangerText: palette.rose300,
  },
};

export const lightTheme: SemanticTheme = {
  mode: "light",
  colors: {
    surfaceBase: palette.slate50,
    surfaceCard: palette.white,
    surfaceElevated: palette.white,

    borderSubtle: palette.slate200,
    borderDefault: palette.slate300,
    borderControl: palette.slate500,

    textPrimary: palette.slate900,
    textSecondary: palette.slate700,
    textMuted: palette.slate500,
    textInverse: palette.white,

    brandPrimary: palette.cyan600,

    income: palette.emerald600,
    incomeFill: palette.emerald600,
    expense: palette.rose600,
    expenseFill: palette.rose600,
    expenseSubtle: palette.rose500,
    warning: palette.amber600,
    warningSubtle: palette.amber500,
    transfer: palette.blue600,
    transferSubtle: palette.blue500,

    overlay: "rgba(15, 23, 42, 0.5)",
    success: palette.emerald600,
    danger: palette.rose600,
    dangerText: palette.rose600,
  },
};
