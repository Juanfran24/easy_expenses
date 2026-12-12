import { spacing } from "@/src/shared/theme/spacing";

type VerticalBounds = { top: number; bottom: number };

export function keyboardOverlap(top: number, height: number, keyboardTop: number | undefined) {
  return keyboardTop === undefined ? 0 : Math.max(0, Math.ceil(top + height - keyboardTop));
}

export function revealOffset(field: VerticalBounds, viewport: VerticalBounds, offset: number, maxOffset: number) {
  const gap = spacing[16];
  const room = viewport.bottom - viewport.top;
  if (room <= 0) return offset;
  if (field.top >= viewport.top && field.bottom + gap <= viewport.bottom) return offset;

  const delta = field.top < viewport.top || field.bottom - field.top + gap * 2 > room
    ? field.top - viewport.top - gap
    : field.bottom + gap - viewport.bottom;
  return Math.min(maxOffset, Math.max(0, offset + delta));
}
