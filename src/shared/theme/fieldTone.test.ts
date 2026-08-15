import { resolveFieldTone } from "./fieldTone";
import { color } from "./colors";

describe("resolveFieldTone", () => {
  it("default: sin error/focus/disabled usa border y textSecondary para el label", () => {
    expect(resolveFieldTone({})).toEqual({
      border: color.border,
      label: color.textSecondary,
      text: color.textPrimary,
      helper: color.textMuted,
      icon: color.textSecondary,
    });
  });

  it("focused sin error usa el color de marca", () => {
    expect(resolveFieldTone({ focused: true })).toMatchObject({
      border: color.brand,
      text: color.textPrimary,
    });
  });

  it("error tiene prioridad sobre focused", () => {
    expect(resolveFieldTone({ focused: true, error: true })).toMatchObject({
      border: color.negative,
      label: color.negative,
      helper: color.negative,
    });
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

  it("el texto nunca cae a textMuted salvo disabled (arregla la deuda de AppTextInput)", () => {
    expect(resolveFieldTone({}).text).not.toBe(color.textMuted);
    expect(resolveFieldTone({ error: true }).text).not.toBe(color.textMuted);
    expect(resolveFieldTone({ focused: true }).text).not.toBe(color.textMuted);
  });
});
