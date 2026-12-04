import { color, getContrastRatio } from "./colors";
import { darkTheme } from "./semantic";

describe("color", () => {
  it("usa Midnight Emerald para la interfaz y conserva los tonos de estado", () => {
    expect(color).toEqual({
      canvas: "#071D16",
      surface: "#0E3B2E",
      surfaceElevated: "#174D38",
      brand: "#5EBE97",
      brandStrong: "#0E3B2E",
      textPrimary: "#D6F7E8",
      textSecondary: "#D6F7E8",
      textMuted: "#D6F7E8CC",
      border: "#2E7D5B",
      positive: "#86EFAC",
      negative: "#F87171",
      warning: "#FDA23B",
      onBrand: "#071D16",
    });
  });
});

it("comparte Midnight Emerald con el tema oscuro y conserva sus colores financieros", () => {
  expect(darkTheme.colors).toMatchObject({
    surfaceBase: color.canvas,
    surfaceCard: color.surface,
    surfaceElevated: color.surfaceElevated,
    brandPrimary: color.brand,
    textInverse: color.onBrand,
    income: "#10B981",
    expense: "#F43F5E",
    warning: "#F59E0B",
    transfer: "#3B82F6",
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
function compositeText(foreground: string, background: string): string {
  if (foreground.length === 7) return foreground;
  const opacity = parseInt(foreground.slice(7), 16) / 255;
  const channels = [1, 3, 5].map((offset) => {
    const text = parseInt(foreground.slice(offset, offset + 2), 16);
    const surface = parseInt(background.slice(offset, offset + 2), 16);
    return Math.round(text * opacity + surface * (1 - opacity)).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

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
    const surface = color[background];
    const ratio = getContrastRatio(compositeText(color[text], surface), surface);
    expect(ratio).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe("contraste de texto sobre superficie de marca", () => {
  it("onBrand sobre brand (texto de botón/CTA) supera AA texto normal", () => {
    const ratio = getContrastRatio(color.onBrand, color.brand);
    expect(ratio).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it("onBrand sobre negative (texto de botón destructivo) supera AA", () => {
    expect(getContrastRatio(color.onBrand, color.negative)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });
});

describe("contraste de componentes no textuales (AA UI, 3:1)", () => {
  it("border sobre canvas alcanza el mínimo de un borde de control visible", () => {
    const ratio = getContrastRatio(color.border, color.canvas);
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
