import { color } from "./colors";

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
// sobre focused. `text` nunca cae a `textMuted` salvo disabled — arregla de
// raíz la deuda del anexo §6.4 en `AppTextInput` ("color de texto equivale
// al muted", indistinguible del placeholder).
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
      label: color.negative,
      text: color.textPrimary,
      helper: color.negative,
      icon: color.negative,
    };
  }
  if (focused) {
    return {
      border: color.brand,
      label: color.textSecondary,
      text: color.textPrimary,
      helper: color.textMuted,
      icon: color.textSecondary,
    };
  }
  return {
    border: color.border,
    label: color.textSecondary,
    text: color.textPrimary,
    helper: color.textMuted,
    icon: color.textSecondary,
  };
}
