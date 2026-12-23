// Tres curvaturas: campos y botones, tarjetas, y paneles. Los círculos, las
// píldoras y las barras de una gráfica usan su propia medida.
export const radius = {
  control: 12,
  md: 12,
  surface: 16,
  lg: 16,
  panel: 24,
  full: 9999, // pills y FAB
} as const;

export type RadiusToken = keyof typeof radius;
