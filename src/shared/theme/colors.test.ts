import { color, getContrastRatio } from "./colors";

describe("color", () => {
  it("fija los 13 tokens semánticos del anexo §5.1", () => {
    expect(color).toEqual({
      canvas: "#18181B",
      surface: "#27272A",
      surfaceElevated: "#35353B",
      brand: "#67E8F9",
      brandStrong: "#155E75",
      textPrimary: "#FAFAFA",
      textSecondary: "#E4E4E7",
      textMuted: "#A1A1AA",
      border: "#71717A",
      positive: "#86EFAC",
      negative: "#F87171",
      warning: "#FDA23B",
      onBrand: "#18181B",
    });
  });
});

describe("getContrastRatio", () => {
  it("da 21:1 entre negro y blanco puros", () => {
    expect(getContrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });

  it("da 1:1 para el mismo color", () => {
    expect(getContrastRatio("#67E8F9", "#67E8F9")).toBeCloseTo(1, 5);
  });

  it("no depende del orden de los argumentos", () => {
    const a = getContrastRatio(color.textPrimary, color.canvas);
    const b = getContrastRatio(color.canvas, color.textPrimary);
    expect(a).toBeCloseTo(b, 10);
  });
});

// Cierre de U-04.1: "cada par de tokens se valida en contraste con su tamaño
// y peso finales, no solo en teoría". Todos los pares de texto/fondo que la
// app usa hoy (canvas/surface/surfaceElevated como fondo) deben superar
// AA para texto normal (4.5:1) — incluye `textMuted`, el token de menor
// contraste, usado en `caption`/`labelMedium` (12–13 px, nunca "texto
// grande" según WCAG aunque el peso sea semibold).
const AA_NORMAL_TEXT = 4.5;
const textOnSurfaceTokens: [keyof typeof color, keyof typeof color][] = [
  ["textPrimary", "canvas"],
  ["textPrimary", "surface"],
  ["textPrimary", "surfaceElevated"],
  ["textSecondary", "canvas"],
  ["textSecondary", "surface"],
  ["textSecondary", "surfaceElevated"],
  ["textMuted", "canvas"],
  ["textMuted", "surface"],
  ["textMuted", "surfaceElevated"],
  ["positive", "canvas"],
  ["positive", "surface"],
  ["negative", "canvas"],
  ["negative", "surface"],
  ["warning", "canvas"],
  ["warning", "surface"],
  ["brand", "canvas"],
  ["brand", "surface"],
];

describe("contraste de texto sobre fondo (AA texto normal, 4.5:1)", () => {
  it.each(textOnSurfaceTokens)("%s sobre %s", (text, background) => {
    const ratio = getContrastRatio(color[text], color[background]);
    expect(ratio).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe("contraste de texto sobre superficie de marca", () => {
  it("onBrand sobre brand (texto de botón/CTA) supera AA texto normal", () => {
    const ratio = getContrastRatio(color.onBrand, color.brand);
    expect(ratio).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe("contraste de componentes no textuales (AA UI, 3:1)", () => {
  it("border sobre canvas alcanza el mínimo de un borde de control visible", () => {
    const ratio = getContrastRatio(color.border, color.canvas);
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
