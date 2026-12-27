import AsyncStorage from "@react-native-async-storage/async-storage";
import { startHiddenAmounts } from "./persistence";
import { setAmountsHidden, useHiddenAmounts } from "./store";

jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(), setItem: jest.fn() }));
const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;
const hidden = () => useHiddenAmounts.getState().hidden;
const saved = () => setItem.mock.calls.map(([, value]) => value);
const settle = () => new Promise((resolve) => setImmediate(resolve));
let stop = () => {};

beforeEach(() => {
  useHiddenAmounts.setState({ hidden: undefined });
  getItem.mockReset().mockResolvedValue(null);
  setItem.mockReset().mockResolvedValue(undefined);
});
afterEach(() => stop());

it.each([[null, false], ["false", false], ["true", true]])("con «%s» guardado empieza en %s, sin volver a guardarlo", async (stored, expected) => {
  getItem.mockResolvedValue(stored);
  stop = startHiddenAmounts();
  await settle();
  expect(hidden()).toBe(expected);
  expect(saved()).toEqual([]);
});

it("si no se puede leer sigue sin decidir, y un toque lo resuelve", async () => {
  getItem.mockRejectedValue(new Error("disk"));
  stop = startHiddenAmounts();
  await settle();
  expect(hidden()).toBeUndefined();
  setAmountsHidden(false);
  await settle();
  expect(saved()).toEqual(["false"]);
});

it("un toque hecho durante la lectura manda y se guarda", async () => {
  let answer!: (value: string | null) => void;
  getItem.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  stop = startHiddenAmounts();
  setAmountsHidden(true);
  answer("false");
  await settle();
  expect(hidden()).toBe(true);
  expect(saved()).toEqual(["true"]);
});

it("guarda los toques rápidos en orden, aunque uno falle", async () => {
  stop = startHiddenAmounts();
  await settle();
  setItem.mockRejectedValueOnce(new Error("disk"));
  setAmountsHidden(true);
  setAmountsHidden(false);
  await settle();
  expect(saved()).toEqual(["true", "false"]);
  expect(hidden()).toBe(false);
});
