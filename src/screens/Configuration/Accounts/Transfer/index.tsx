import React, { useState } from "react";
import { Alert, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import { DateAndTimeFields } from "@/src/components/DateTimeField/DateAndTimeFields";
import { TextField } from "@/src/components/TextField";
import { OptionalFields, PlanFormGroup } from "@/src/components/PlanningForm";
import Typography from "@/src/components/Typography";
import { color } from "@/src/shared/theme/colors";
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
  const notifySuccess = useSuccessNotice();
  const route = useRoute<AccountTransferRouteProp>();
  const { activeSpace } = useActiveSpace();
  const canTransfer = !!activeSpace && activeSpace.role !== "viewer";
  const { data: accounts = [] } = useAccounts();
  const createTransactionMutation = useCreateTransaction();

  const currency = activeSpace?.space.baseCurrency ?? "COP";
  const timezone = activeSpace?.space.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const options = selectableAccounts(accounts).map((account) => ({ label: account.name, value: account.id }));

  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [sourceAccountId, setSourceAccountId] = useState<string | null>(route.params?.sourceAccountId ?? null);
  const [destinationAccountId, setDestinationAccountId] = useState<string | null>(null);
  const [occurredAt, setOccurredAt] = useState<Date>(new Date());
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>();
  const discard = useDiscardChanges(navigation, [amountMinor, sourceAccountId, destinationAccountId, occurredAt, note]);

  const destinationOptions = options.filter((option) => option.value !== sourceAccountId);

  const handleTransfer = async () => {
    if (!canTransfer) return;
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
      notifySuccess("Transferencia registrada");
      discard.leaveAfterSave(() => navigation.goBack());
    } catch (error) {
      console.error("Error al registrar la transferencia:", error);
      Alert.alert("Error", "No se pudo registrar la transferencia. Inténtalo de nuevo.");
    }
  };

  return (
    <ScreenScaffold
      scroll
      header={<AppTopBar title="Transferir" onBack={() => navigation.goBack()} />}
      footer={<AppButton title="Transferir" onPress={handleTransfer} disabled={!canTransfer} loading={createTransactionMutation.isPending} />}
    >
      {discard.dialog}

      <View style={{ marginTop: spacing[16], marginBottom: spacing[32], gap: formFieldGap }}>
        <Typography.BodyMedium styles={{ color: color.textSecondary }}>Mueve dinero entre tus cuentas sin registrar un ingreso ni un gasto.</Typography.BodyMedium>
        <View style={{ backgroundColor: color.brandStrong, borderRadius: 20, padding: spacing[16] }}>
          <AmountField
            label="Monto"
            appearance="prominent"
            amountMinor={amountMinor}
            currency={currency}
            onChangeAmount={setAmountMinor}
            error={!!amountError}
            errorText={amountError}
          />
        </View>

        <PlanFormGroup title="Entre tus cuentas">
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
        </PlanFormGroup>

        <DateAndTimeFields value={occurredAt} onChange={setOccurredAt} timezone={timezone} />

        <OptionalFields title="Añadir una nota (opcional)">
          <TextField label="Nota (opcional)" value={note} onChangeText={setNote} placeholder="Ejemplo: Ahorro del mes" />
        </OptionalFields>
      </View>
    </ScreenScaffold>
  );
};

export default Transfer;
