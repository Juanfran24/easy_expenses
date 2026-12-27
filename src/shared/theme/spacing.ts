// Escala de espaciado del anexo §5.3. Claves numéricas: solo estos nueve
// valores están en la escala — usar `spacing[16]`, no un `16` suelto.
export const spacing = {
  2: 2,
  4: 4,
  6: 6,
  8: 8,
  10: 10,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
  32: 32,
  40: 40,
  48: 48,
} as const;

export type SpacingScale = keyof typeof spacing;

// Reglas semánticas explícitas del anexo §5.3 sobre la misma escala.
export const screenPaddingHorizontal = {
  regular: spacing[24], // 390–430 px
  compact: spacing[16], // < 360 px
  compactBreakpoint: 360,
} as const;

// El anexo acepta 20 o 24 para el gap entre controles de formulario; 20 es
// el valor por defecto, 24 queda disponible en `spacing[24]` para formularios
// con más aire.
export const formFieldGap = spacing[20];

export const labelToControlGap = spacing[8];
