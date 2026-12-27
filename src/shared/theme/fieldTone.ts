import { color } from "./colors";
import { darkTheme } from "./semantic";

export interface FieldToneInput {
  error?: boolean;
  focused?: boolean;
  disabled?: boolean;
}

export interface FieldToneColors {
  border: string;
  label: string;
  text: string;
  helper: string;
  icon: string;
}

// Compartido por TextField/SelectField/DateTimeField (anexo §6.3: mismos
// estados, mismo lenguaje visual) — evita que cada primitiva de campo
// resuelva sus colores de forma divergente. disabled atenúa todo a
// `textMuted` (incluso si error/focused también son true: un campo
// deshabilitado no debe leerse como "en error"). error tiene prioridad
// sobre focused. El borde activo se aclara y el borde en reposo usa un
// gris que sigue siendo visible sobre el fondo, tarjetas y hojas.
export function resolveFieldTone({ error, focused, disabled }: FieldToneInput): FieldToneColors {
  if (disabled) {
    return {
      border: color.border,
      label: color.textMuted,
      text: color.textMuted,
      helper: color.textMuted,
      icon: color.textMuted,
    };
  }
  if (error) {
    return {
      border: color.negative,
      label: darkTheme.colors.dangerText,
      text: color.textPrimary,
      helper: darkTheme.colors.dangerText,
      icon: color.negative,
    };
  }
  if (focused) {
    return {
      border: color.textPrimary,
      label: color.textSecondary,
      text: color.textPrimary,
      helper: color.textMuted,
      icon: color.textSecondary,
    };
  }
  return {
    border: color.borderControl,
    label: color.textSecondary,
    text: color.textPrimary,
    helper: color.textMuted,
    icon: color.textSecondary,
  };
}
