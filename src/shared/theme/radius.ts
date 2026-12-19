// Radios del anexo §5.3.
export const radius = {
  control: 8, // inputs y botones
  surface: 12, // tarjetas y sheets (el anexo acepta 10–12; 12 es el valor por defecto)
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999, // pills y FAB
} as const;

export type RadiusToken = keyof typeof radius;
