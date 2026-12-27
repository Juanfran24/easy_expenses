import { keyboardOverlap, revealOffset } from "./geometry";

it("solo reserva el solapamiento que no resolvió la ventana", () => {
  expect(keyboardOverlap(24, 536, 560)).toBe(0);
  expect(keyboardOverlap(24, 716, 560)).toBe(180);
  expect(keyboardOverlap(24, 716, undefined)).toBe(0);
});

it("desplaza solo lo necesario para mostrar un campo por debajo o por encima", () => {
  const viewport = { top: 24, bottom: 544 };
  expect(revealOffset({ top: 480, bottom: 570 }, viewport, 100, 300)).toBe(142);
  expect(revealOffset({ top: 12, bottom: 52 }, viewport, 100, 300)).toBe(72);
  expect(revealOffset({ top: 78, bottom: 126 }, viewport, 100, 300)).toBe(100);
});

it("limita el recorrido y alinea el inicio de un campo más alto que la ventana", () => {
  const viewport = { top: 100, bottom: 240 };
  expect(revealOffset({ top: 175, bottom: 375 }, viewport, 30, 240)).toBe(89);
  expect(revealOffset({ top: 190, bottom: 250 }, viewport, 30, 40)).toBe(40);
});
