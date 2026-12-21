import React, { useState } from "react";
import { StyleSheet } from "react-native";
import { AppButton } from "@/src/components/AppButton";
import { BottomSheet } from "@/src/components/BottomSheet";
import { KeyboardFormScroll } from "@/src/components/KeyboardForm";
import { TextField } from "@/src/components/TextField";
import Typography from "@/src/components/Typography";
import { spacing } from "@/src/shared/theme/spacing";
import { BankAlertReview } from "./BankAlertReview";
import { readBankAlertDraft, type BankAlertDraft } from "./parseBankAlert";

// Manual entry: the pasted text lives only in this component's state and is
// never stored. No reception date is assumed, so a dateless push is rejected
// instead of being dated to the moment it was pasted.
export function ImportAlertSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [unrecognized, setUnrecognized] = useState(false);
  const [draft, setDraft] = useState<BankAlertDraft>();

  if (draft) return <BankAlertReview draft={draft} onClose={onClose} onSaved={onClose} />;

  const review = () => {
    const detected = readBankAlertDraft(text);
    setUnrecognized(!detected);
    if (detected) {
      setText("");
      setDraft(detected);
    }
  };

  return (
    <BottomSheet visible title="Importar alerta" onClose={onClose} keyboardAware>
      <KeyboardFormScroll keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Typography.BodyMedium>
          Pega el texto de un SMS o una notificación de tu banco. Solo se usa para llenar el formulario.
        </Typography.BodyMedium>
        <TextField label="Texto de la alerta" value={text} testID="bank-alert-text" multiline numberOfLines={4}
          maxLength={2_000} autoCorrect={false}
          onChangeText={(value) => { setText(value); setUnrecognized(false); }}
          error={unrecognized}
          errorText={unrecognized ? "No reconocimos esta alerta" : undefined}
          helperText={unrecognized ? undefined : "Debe incluir el monto en COP y la fecha del movimiento."} />
        <AppButton title="Revisar alerta" disabled={!text.trim()} onPress={review} />
      </KeyboardFormScroll>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { padding: spacing[20], gap: spacing[12] },
});
