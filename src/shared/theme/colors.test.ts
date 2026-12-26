import { color, getContrastRatio } from "./colors";
import { darkTheme } from "./semantic";

describe("color", () => {
  it("usa grises para la interfaz y deja el esmeralda para la marca", () => {
    expect(color).toEqual({
      canvas: "#161616",
      surface: "#222222",
      surfaceElevated: "#2C2C2C",
      brand: "#5EBE97",
      textPrimary: "#F7F7F7",
      textSecondary: "#B1B1B1",
      textMuted: "#B1B1B1",
      borderSubtle: "#3A3A3A",
      border: "#4A4A4A",
      borderControl: "#7A7A7A",
      positive: "#B1B1B1",
      negative: "#FB7185",
      warning: "#F59E0B",
      onBrand: "#071D16",
    });
  });
});

it("comparte los grises con el tema oscuro; los ingresos van en blanco y los gastos en rojo", () => {
  expect(darkTheme.colors).toMatchObject({
    surfaceBase: color.canvas,
    surfaceCard: color.surface,
    surfaceElevated: color.surfaceElevated,
    brandPrimary: color.brand,
    textInverse: color.onBrand,
    income: "#F7F7F7",
    incomeFill: "#B1B1B1",
    expense: "#FB7185",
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
  it.each(["canvas", "surface", "surfaceElevated"] as const)("el borde de un campo se ve sobre %s", (background) => {
    expect(getContrastRatio(color.borderControl, color[background])).toBeGreaterThanOrEqual(3);
  });

  it.each(["incomeFill", "expenseFill"] as const)("las barras %s se ven sobre la tarjeta y su riel", (fill) => {
    for (const background of [color.canvas, color.surface]) {
      expect(getContrastRatio(darkTheme.colors[fill], background)).toBeGreaterThanOrEqual(3);
    }
  });
});
