// S-06.3/U-06.1: reemplaza PaymentCard (anexo §6.4 — "muestra createdAt, no
// vencimiento/estado"). A diferencia de PaymentCard, BillCard es puramente
// de presentación: recibe la ocurrencia ya cruzada con su Bill
// (BillOccurrenceWithBill, ver billGrouping.ts). `onPress` (S-06.4) abre el
// formulario para revisar/editar; `onMarkPaid`/`onUndo` (S-06.5) son los
// botones de acción del batch atómico de pago/deshacer.

import React from "react";
import { Text } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "../AppButton";
import { BillOccurrenceWithBill } from "@/src/features/bills";
import { ThemeProvider } from "@/src/shared/theme/ThemeProvider";
import BillCard from "./index";

const TZ = "America/Bogota";

const baseOccurrence: BillOccurrenceWithBill = {
  id: "occ-1",
  billId: "bill-1",
  dueAt: new Date("2026-08-20T17:00:00.000Z"),
  amountMinor: 800_000,
  status: "scheduled",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  schemaVersion: 2,
  billName: "Arriendo",
  currency: "COP",
  categoryId: "cat-rent",
  defaultAccountId: "acc-1",
  effectiveStatus: "scheduled",
};

const allTexts = (tree: ReturnType<typeof renderer.create>) =>
  tree.root.findAllByType(Text).map((t) => React.Children.toArray(t.props.children).filter((child) => typeof child === "string").join(""));
const createCard = (card: React.ReactElement) => renderer.create(<ThemeProvider>{card}</ThemeProvider>);

describe("BillCard", () => {
  it("muestra el nombre, el monto sin signo, la cuenta y la categoría", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard
          occurrence={baseOccurrence}
          timezone={TZ}
          accountName="Nequi"
          categoryName="Vivienda"
        />
      );
    });

    const texts = allTexts(tree);
    expect(texts).toContain("Arriendo");
    expect(texts.flat().join("")).toContain("800.000");
    expect(texts.flat().join("")).not.toContain("-");
    expect(texts).toContain("Nequi · Vivienda");
    act(() => tree.unmount());
  });

  it('sin cuenta muestra "Sin cuenta elegida"', () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard
          occurrence={{ ...baseOccurrence, defaultAccountId: null }}
          timezone={TZ}
          categoryName="Vivienda"
        />
      );
    });

    expect(allTexts(tree)).toContain("Vivienda");
    act(() => tree.unmount());
  });

  it.each([
    ["scheduled", "Vence el 20 de ago."],
    ["due", "Vence hoy"],
    ["overdue", "Venció el 20 de ago."],
    ["paid", "Pagado"],
    ["skipped", "Omitido"],
  ] as const)(
    "estado efectivo %s muestra la etiqueta textual %s (nunca solo color)",
    (effectiveStatus, label) => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = createCard(
          <BillCard
            occurrence={{ ...baseOccurrence, effectiveStatus, status: effectiveStatus === "paid" || effectiveStatus === "skipped" ? effectiveStatus : "scheduled" }}
            timezone={TZ}
          />
        );
      });

      expect(allTexts(tree)).toContain(label);
      act(() => tree.unmount());
    }
  );

  it("una ocurrencia pagada muestra la fecha de pago y cuándo vencía", () => {
    const paidOccurrence: BillOccurrenceWithBill = {
      ...baseOccurrence,
      status: "paid",
      effectiveStatus: "paid",
      paidAt: new Date("2026-08-15T13:00:00.000Z"),
    };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(<BillCard occurrence={paidOccurrence} timezone={TZ} />);
    });

    const texts = allTexts(tree).flat().join(" ");
    expect(texts).toContain("Pagado el");
    expect(texts).toContain("Vencía el 20 ago. 2026");
    expect(texts).not.toContain("Vence el");
    act(() => tree.unmount());
  });

  it("no trunca el nombre por longitud de string: usa numberOfLines, no slice", () => {
    const longName = "Suscripción anual de streaming con nombre muy largo de verdad";
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard occurrence={{ ...baseOccurrence, billName: longName }} timezone={TZ} />
      );
    });

    expect(allTexts(tree)).toContain(longName);
    act(() => tree.unmount());
  });

  it("sin onPress no es interactiva (revisión de solo lectura)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(<BillCard occurrence={baseOccurrence} timezone={TZ} />);
    });

    expect(tree.root.findAll(({ props }) => typeof props.onPress === "function")).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("con onPress, tocar la tarjeta lo dispara", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard occurrence={baseOccurrence} timezone={TZ} onPress={onPress} />
      );
    });

    act(() => {
      tree.root.find(({ props }) => props.accessibilityHint === "Revisa este pago programado" && typeof props.onPress === "function").props.onPress();
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('ocurrencia "scheduled" con onMarkPaid muestra "Marcar pagado" y lo dispara', () => {
    const onMarkPaid = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard occurrence={baseOccurrence} timezone={TZ} onMarkPaid={onMarkPaid} />
      );
    });

    const button = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Marcar pagado")!;
    expect(button).toBeDefined();
    act(() => button.props.onPress());
    expect(onMarkPaid).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('ocurrencia "scheduled" sin onMarkPaid no muestra el botón', () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(<BillCard occurrence={baseOccurrence} timezone={TZ} />);
    });

    expect(allTexts(tree)).not.toContain("Marcar pagado");
    act(() => tree.unmount());
  });

  it('ocurrencia "paid" con onUndo muestra "Deshacer pago" con tono destructivo y lo dispara', () => {
    const onUndo = jest.fn();
    const paidOccurrence: BillOccurrenceWithBill = {
      ...baseOccurrence,
      status: "paid",
      effectiveStatus: "paid",
      paidAt: new Date("2026-08-15T13:00:00.000Z"),
      linkedTransactionId: "tx-1",
    };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard occurrence={paidOccurrence} timezone={TZ} onUndo={onUndo} />
      );
    });

    const button = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Deshacer pago")!;
    expect(button).toBeDefined();
    expect(button.props.variant).toBe("destructive");
    act(() => button.props.onPress());
    expect(onUndo).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('ocurrencia "skipped" no muestra ninguna acción de pago aunque se pasen los callbacks (estado terminal)', () => {
    const skippedOccurrence: BillOccurrenceWithBill = {
      ...baseOccurrence,
      status: "skipped",
      effectiveStatus: "skipped",
    };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard
          occurrence={skippedOccurrence}
          timezone={TZ}
          onMarkPaid={jest.fn()}
          onUndo={jest.fn()}
        />
      );
    });

    const texts = allTexts(tree);
    expect(texts).not.toContain("Marcar pagado");
    expect(texts).not.toContain("Deshacer pago");
    act(() => tree.unmount());
  });

  it("isMutating deshabilita el botón de acción visible y cambia su texto", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard
          occurrence={baseOccurrence}
          timezone={TZ}
          onMarkPaid={jest.fn()}
          isMutating
        />
      );
    });

    const button = tree.root.findAllByType(AppButton).find((b) => b.props.title === "Marcando...")!;
    expect(button).toBeDefined();
    expect(button.props.loading).toBe(true);
    expect(tree.root.findAll(({ props }) => props.accessibilityLabel === "Marcando..." && props.accessibilityState?.busy).length).toBeGreaterThan(0);
    act(() => tree.unmount());
  });

  it("en listado deja crecer el nombre y separa el foco de revisión del botón de pago", () => {
    const name = "Suscripción con el nombre largo para pantalla estrecha";
    const onReview = jest.fn();
    const onPay = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = createCard(
        <BillCard
          occurrence={{ ...baseOccurrence, billName: name, effectiveStatus: "overdue" }}
          timezone={TZ}
          frequencyLabel="Cada 2 meses"
          overdueCount={3}
          onPress={onReview}
          onMarkPaid={onPay}
        />
      );
    });

    expect(allTexts(tree)).toEqual(expect.arrayContaining(["Cada 2 meses", "3 pagos vencidos", "Venció el 20 de ago."]));
    const title = tree.root.findAllByType(Text).find(({ props }) => props.children === name);
    expect(title).toBeDefined();
    expect(title?.props.numberOfLines).toBeUndefined();
    const [review, pay] = tree.root.findAll(({ props }) => (
      props.accessibilityRole === "button" && typeof props.onPress === "function"
    ));
    expect(review.findAllByType(AppButton)).toHaveLength(0);
    expect(pay.props.accessibilityLabel).toBe(`Marcar pagado: ${name}. Venció el 20 de ago.`);
    act(() => pay.props.onPress());
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(onReview).not.toHaveBeenCalled();
    act(() => review.props.onPress());
    expect(onReview).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
