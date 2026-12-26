import { AppDialog } from "../AppDialog";
import type { DueChoice } from "@/src/features/bills";

export const askSkipPayment = ({ next, onConfirm, onCancel }: {
  /** «El siguiente de Gimnasio será el 5 de enero», without the final period. */
  next?: string;
  onConfirm: () => void;
  onCancel?: () => void;
}) => AppDialog.alert(
  "¿Omitir este pago?",
  next ? `No contará como gasto. ${next}.` : "No contará como gasto y saldrá de tus pendientes.",
  [{ text: "Volver", style: "cancel", onPress: onCancel }, { text: "Omitir pago", onPress: onConfirm }],
);

/** `dueCount` and `dueTotal` are what is due today or earlier, from `summarizeStopRepeating`. */
export const askStopRepeating = ({ billName, dueCount, dueTotal, onConfirm, onCancel }: {
  billName: string;
  dueCount: number;
  /** Already formatted, so that a hidden amount stays hidden. */
  dueTotal: string;
  onConfirm: (due: DueChoice) => void;
  onCancel?: () => void;
}) => {
  const title = `¿Dejar de repetir ${billName}?`;
  const message = "No se volverá a programar. Lo que ya pagaste sigue en tu historial.";
  const back = { text: "Volver", style: "cancel", onPress: onCancel } as const;
  if (dueCount === 0) {
    // «keep»: if one becomes due before the person answers, it is not omitted without asking.
    AppDialog.alert(title, message, [back, { text: "Dejar de repetir", onPress: () => onConfirm("keep") }]);
    return;
  }
  const one = dueCount === 1;
  const question = one
    ? `Tienes un pago pendiente de ${dueTotal}. ¿Todavía lo debes?`
    : `Tienes ${dueCount} pagos pendientes por ${dueTotal}. ¿Todavía los debes?`;
  AppDialog.alert(title, `${message}\n\n${question}`, [
    { text: one ? "Sí, dejarlo pendiente" : "Sí, dejarlos pendientes", onPress: () => onConfirm("keep") },
    { text: one ? "No, omitirlo también" : "No, omitirlos también", onPress: () => onConfirm("skip") },
    back,
  ]);
};
