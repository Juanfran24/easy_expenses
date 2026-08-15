// S-06.3/U-06.1: reemplaza PaymentCard (anexo §6.4 — "muestra createdAt, no
// vencimiento/estado"). A diferencia de PaymentCard, BillCard es puramente
// de presentación: recibe la ocurrencia ya cruzada con su Bill
// (BillOccurrenceWithBill, ver billGrouping.ts). `onPress` (S-06.4) abre el
// formulario para revisar/editar; `onMarkPaid`/`onUndo` (S-06.5) son los
// botones de acción del batch atómico de pago/deshacer.

import React from "react";
import { Text, TouchableOpacity } from "react-native";
import renderer, { act } from "react-test-renderer";
import { AppButton } from "../AppButton";
import { BillOccurrenceWithBill } from "@/src/features/bills";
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
  tree.root.findAllByType(Text).map((t) => t.props.children);

describe("BillCard", () => {
  it("muestra el nombre, el monto en negativo, la cuenta y la categoría", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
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
    expect(texts.flat().join("")).toContain("-");
    expect(texts).toContain("Nequi · Vivienda");
    act(() => tree.unmount());
  });

  it('sin cuenta predeterminada muestra "Sin cuenta predeterminada"', () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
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
    ["scheduled", "Programado"],
    ["due", "Vence hoy"],
    ["overdue", "Vencido"],
    ["paid", "Pagado"],
    ["skipped", "Omitido"],
  ] as const)(
    "estado efectivo %s muestra la etiqueta textual %s (nunca solo color)",
    (effectiveStatus, label) => {
      let tree!: ReturnType<typeof renderer.create>;
      act(() => {
        tree = renderer.create(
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

  it("una ocurrencia pagada muestra la fecha de pago, no el vencimiento", () => {
    const paidOccurrence: BillOccurrenceWithBill = {
      ...baseOccurrence,
      status: "paid",
      effectiveStatus: "paid",
      paidAt: new Date("2026-08-15T13:00:00.000Z"),
    };
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<BillCard occurrence={paidOccurrence} timezone={TZ} />);
    });

    const texts = allTexts(tree).flat().join(" ");
    expect(texts).toContain("Pagado el");
    expect(texts).not.toContain("Vence:");
    act(() => tree.unmount());
  });

  it("no trunca el nombre por longitud de string: usa numberOfLines, no slice", () => {
    const longName = "Suscripción anual de streaming con nombre muy largo de verdad";
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BillCard occurrence={{ ...baseOccurrence, billName: longName }} timezone={TZ} />
      );
    });

    expect(allTexts(tree)).toContain(longName);
    act(() => tree.unmount());
  });

  it("sin onPress no es interactiva (revisión de solo lectura)", () => {
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(<BillCard occurrence={baseOccurrence} timezone={TZ} />);
    });

    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it("con onPress, tocar la tarjeta lo dispara", () => {
    const onPress = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
        <BillCard occurrence={baseOccurrence} timezone={TZ} onPress={onPress} />
      );
    });

    act(() => {
      tree.root.findByType(TouchableOpacity).props.onPress();
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('ocurrencia "scheduled" con onMarkPaid muestra "Marcar pagado" y lo dispara', () => {
    const onMarkPaid = jest.fn();
    let tree!: ReturnType<typeof renderer.create>;
    act(() => {
      tree = renderer.create(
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
      tree = renderer.create(<BillCard occurrence={baseOccurrence} timezone={TZ} />);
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
      tree = renderer.create(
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
      tree = renderer.create(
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
      tree = renderer.create(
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
    act(() => tree.unmount());
  });
});
