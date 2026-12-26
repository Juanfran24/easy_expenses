import { resolveFieldTone } from "./fieldTone";
import { color, getContrastRatio } from "./colors";
import { darkTheme } from "./semantic";

describe("resolveFieldTone", () => {
  it("default: el borde del campo sigue visible sobre superficies elevadas", () => {
    expect(resolveFieldTone({})).toEqual({
      border: color.borderControl,
      label: color.textSecondary,
      text: color.textPrimary,
      helper: color.textMuted,
      icon: color.textSecondary,
    });
    expect(getContrastRatio(resolveFieldTone({}).border, color.surfaceElevated)).toBeGreaterThanOrEqual(3);
  });

  it("focused sin error resalta el borde con el tono más claro", () => {
    expect(resolveFieldTone({ focused: true })).toMatchObject({
      border: color.textPrimary,
      text: color.textPrimary,
    });
  });

  it("error tiene prioridad sobre focused", () => {
    expect(resolveFieldTone({ focused: true, error: true })).toMatchObject({
      border: color.negative,
      label: darkTheme.colors.dangerText,
      helper: darkTheme.colors.dangerText,
    });
  });

  it.each(["canvas", "surface", "surfaceElevated"] as const)("el texto de error se lee sobre %s", (background) => {
    const { label, helper } = resolveFieldTone({ error: true });
    expect(getContrastRatio(label, color[background])).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(helper, color[background])).toBeGreaterThanOrEqual(4.5);
  });

  it("disabled atenúa todo a textMuted incluso si error o focused son true", () => {
    expect(resolveFieldTone({ disabled: true, error: true, focused: true })).toEqual({
      border: color.border,
      label: color.textMuted,
      text: color.textMuted,
      helper: color.textMuted,
      icon: color.textMuted,
    });
  });

  it("el texto escrito conserva contraste AA incluso con error o foco", () => {
    for (const state of [{}, { error: true }, { focused: true }]) {
      expect(getContrastRatio(resolveFieldTone(state).text, color.surfaceElevated)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
