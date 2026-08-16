import React, { useState } from "react";
import { Alert, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { DateTimeField } from "@/src/components/DateTimeField";
import { TextField } from "@/src/components/TextField";
import { RootStackParamList } from "@/src/navigation";
import { isSafeAmountMinor } from "@/src/domain/money";
import { selectableAccounts, useAccounts } from "@/src/features/accounts";
import { useCreateTransaction } from "@/src/features/transactions";
import { useActiveSpace } from "@/src/features/spaces";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";
import { Navigation } from "@/src/utils";

type AccountTransferRouteProp = RouteProp<RootStackParamList, "AccountTransfer">;

// Anexo §8.3 (transferencia): monto, origen, destino, fecha y hora, nota
// opcional. Cierre: origen y destino no pueden coincidir; transferir no
// cambia el patrimonio total del espacio (garantizado por
// `createTransaction`/`transactionInvariants` — un solo registro
// `type: "transfer"`, no dos movimientos de ingreso/gasto separados).
const Transfer = () => {
  const navigation = Navigation();
  const route = useRoute<AccountTransferRouteProp>();
  const { activeSpace } = useActiveSpace();
  const { data: accounts = [] } = useAccounts();
  const createTransactionMutation = useCreateTransaction();

  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const options = selectableAccounts(accounts).map((account) => ({ label: account.name, value: account.id }));

  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [sourceAccountId, setSourceAccountId] = useState<string | null>(route.params?.sourceAccountId ?? null);
  const [destinationAccountId, setDestinationAccountId] = useState<string | null>(null);
  const [occurredAt, setOccurredAt] = useState<Date>(new Date());
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>();

  const destinationOptions = options.filter((option) => option.value !== sourceAccountId);

  const handleTransfer = async () => {
    if (amountMinor === null || !isSafeAmountMinor(amountMinor)) {
      setAmountError("El monto debe ser un valor mayor que cero.");
      return;
    }
    setAmountError(undefined);

    if (!sourceAccountId || !destinationAccountId) {
      Alert.alert("Error", "Selecciona la cuenta de origen y la de destino.");
      return;
    }
    if (sourceAccountId === destinationAccountId) {
      Alert.alert("Error", "La cuenta de origen y la de destino deben ser distintas.");
      return;
    }

    try {
      await createTransactionMutation.mutateAsync({
        type: "transfer",
        amountMinor,
        currency,
        occurredAt,
        sourceAccountId,
        destinationAccountId,
        note: note.trim() || undefined,
      });
      Alert.alert("Éxito", "Transferencia registrada correctamente");
      navigation.goBack();
    } catch (error) {
      console.error("Error al registrar la transferencia:", error);
      Alert.alert("Error", "No se pudo registrar la transferencia. Inténtalo de nuevo.");
    }
  };

  return (
    <ScreenScaffold scroll>
      <AppTopBar title="Transferir" onBack={() => navigation.goBack()} />

      <View style={{ marginTop: spacing[16], marginBottom: spacing[32], gap: formFieldGap }}>
        <AmountField
          label="Monto"
          amountMinor={amountMinor}
          currency={currency}
          onChangeAmount={setAmountMinor}
          error={!!amountError}
          errorText={amountError}
        />

        <SelectField
          label="Cuenta de origen"
          value={sourceAccountId}
          options={options}
          onChange={(value) => {
            setSourceAccountId(value);
            if (value === destinationAccountId) setDestinationAccountId(null);
          }}
        />

        <SelectField
          label="Cuenta de destino"
          value={destinationAccountId}
          options={destinationOptions}
          onChange={setDestinationAccountId}
        />

        <DateTimeField label="Fecha y hora" value={occurredAt} onChange={setOccurredAt} variant="datetime" />

        <TextField label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ejemplo: Ahorro del mes" />
      </View>

      <View style={{ marginBottom: spacing[32] }}>
        <AppButton title="Transferir" onPress={handleTransfer} loading={createTransactionMutation.isPending} />
      </View>
    </ScreenScaffold>
  );
};

export default Transfer;
