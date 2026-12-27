import React from "react";
import { TextInput } from "react-native";
import { act } from "react-test-renderer";
import { ImportAlertSheet } from "./ImportAlertSheet";
import { hasText, press, render, type Tree } from "./test/bankAlertTestHelpers";

type ReviewProps = { draft: unknown; onClose: () => void; onSaved: (id: string) => void };
const mockReview = jest.fn<null, [ReviewProps]>(() => null);
jest.mock("./BankAlertReview", () => ({ BankAlertReview: (props: ReviewProps) => mockReview(props) }));

const paste = (tree: Tree, text: string) => act(() => {
  tree.root.findAllByType(TextInput).find(({ props }) => props.testID === "bank-alert-text")!.props.onChangeText(text);
});

beforeEach(() => mockReview.mockClear());

it("pegar una alerta reconocida abre la revisión", async () => {
  const onClose = jest.fn();
  const tree = await render(<ImportAlertSheet onClose={onClose} />);
  paste(tree, "Bancolombia: Compraste $48.900 en Mercado Palma el 04/12/2026 a las 13:12");
  await press(tree, "Revisar alerta");
  expect(mockReview).toHaveBeenLastCalledWith(expect.objectContaining({
    draft: expect.objectContaining({ amountMinor: 48_900, civilDate: "2026-12-04", civilTime: "13:12" }),
  }));
  expect(hasText(tree, "No reconocimos esta alerta")).toBe(false);
  await act(async () => mockReview.mock.lastCall![0].onClose());
  expect(onClose).toHaveBeenCalled();
  act(() => tree.unmount());
});

it("un texto no reconocido muestra «No reconocimos esta alerta»", async () => {
  const tree = await render(<ImportAlertSheet onClose={jest.fn()} />);
  paste(tree, "Hola, tu código de verificación es 123456");
  await press(tree, "Revisar alerta");
  expect(hasText(tree, "No reconocimos esta alerta")).toBe(true);
  expect(mockReview).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
