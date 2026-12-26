import React, { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { AppDialog } from "@/src/components/AppDialog";
import { RouteProp, useRoute } from "@react-navigation/native";
import { FinanceFormScaffold } from "@/src/components/FinanceFormScaffold";
import { ScreenBackHeader } from "@/src/components/ScreenBackHeader";
import { PlanFormGroup } from "@/src/components/PlanningForm";
import { useDiscardChanges } from "@/src/components/ConfirmDialog/useDiscardChanges";
import { useSuccessNotice } from "@/src/components/SuccessNotice";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import Typography from "@/src/components/Typography";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { RootStackParamList } from "@/src/navigation";
import { UnconfirmedWriteError, type WriteAttempt } from "@/src/data/firebase/documentAccess";
import { AccountType } from "@/src/models/Account";
import { isSafeBalanceMinor } from "@/src/domain/money";
import { ACCOUNT_TYPE_OPTIONS, useAccounts, useCreateAccount, useUpdateAccount } from "@/src/features/accounts";
import { useUserSpaces } from "@/src/features/spaces";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";
import { appearanceSwatches } from "@/src/shared/theme/appearanceSwatches";
import { color } from "@/src/shared/theme/colors";
import { spacing } from "@/src/shared/theme/spacing";
import { radius } from "@/src/shared/theme/radius";

type CreateAccountRouteProp = RouteProp<RootStackParamList, "CreateAccount">;

// Misma paleta que CreateCategory (deuda ya señalada en U-00.2/§6.4: dos
// copias divergentes entre esa pantalla y store/DEFAULT_CATEGORIES).
// Unificarla es alcance de U-02.3, no de esta ficha — una tercera copia no
// empeora la naturaleza del problema, solo lo deja igual de visible. El
// anexo §8.3 también pide un ícono opcional, pero `Account` (S-04.4) no
// declara ese campo — extenderlo es un cambio de modelo/repositorio fuera
// de una sesión de UI; el ícono mostrado sigue derivándose del tipo
// (`AccountCard`/`ACCOUNT_TYPE_ICONS`), documentado como pendiente al
// cierre de esta sesión.
const COLOR_PALETTE = [
  "#FAFAFA",
  "#37CAA0",
  "#7667F9",
  "#FD5EED",
  "#FDA23B",
  "#FD523B",
  "#3BC3FD",
  "#74DB6B",
];
const colorName = (hex: string) => appearanceSwatches.find(([, value]) => value === hex)?.[0];

const CreateAccount = () => {
  const navigation = Navigation();
  const notifySuccess = useSuccessNotice();
  const route = useRoute<CreateAccountRouteProp>();
  const editingAccount = route.params?.account;
  const isEditing = !!editingAccount;
  const preset = route.params?.preset;

  // ADR-0004: la moneda de una cuenta siempre es la del espacio activo, sin
  // selector propio.
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const membership = userSpaces?.find((entry) => entry.space.id === activeSpaceId);
  const currency = membership?.space.baseCurrency ?? "COP";
  const canWrite = !!membership && membership.role !== "viewer";

  const { data: accounts = [] } = useAccounts();
  const createAccountMutation = useCreateAccount();
  const updateAccountMutation = useUpdateAccount();
  const isSaving = createAccountMutation.isPending || updateAccountMutation.isPending;

  const [type, setType] = useState<AccountType>(editingAccount?.type ?? preset?.type ?? "cash");
  const [name, setName] = useState(editingAccount?.name ?? preset?.name ?? "");
  const [amountMinor, setAmountMinor] = useState<number | null>(editingAccount?.openingBalanceMinor ?? 0);
  const [accountColor, setAccountColor] = useState(editingAccount?.color ?? COLOR_PALETTE[0]);
  const [includeInTotal, setIncludeInTotal] = useState(editingAccount?.includeInTotal ?? true);
  const [nameError, setNameError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();
  const attempt = useRef<WriteAttempt>({});
  const [unconfirmed, setUnconfirmed] = useState(false);
  const discard = useDiscardChanges(navigation, [type, name, amountMinor, accountColor, includeInTotal]);

  const handleSave = async () => {
    if (!canWrite || isSaving) return;
    let hasError = false;
    if (!name.trim()) {
      setNameError("Escribe un nombre para la cuenta.");
      hasError = true;
    } else {
      setNameError(undefined);
    }

    if (amountMinor === null || !isSafeBalanceMinor(amountMinor)) {
      setAmountError(isEditing ? "Escribe el saldo inicial. Puede ser cero." : "Escribe cuánto hay hoy en la cuenta. Puede ser cero.");
      hasError = true;
    } else {
      setAmountError(undefined);
    }

    if (hasError) return;

    try {
      if (isEditing && editingAccount) {
        await updateAccountMutation.mutateAsync({
          accountId: editingAccount.id,
          patch: { name, color: accountColor, openingBalanceMinor: amountMinor as number, includeInTotal },
        });
      } else {
        await createAccountMutation.mutateAsync({
          name,
          type,
          currency,
          openingBalanceMinor: amountMinor as number,
          includeInTotal,
          sortOrder: accounts.length,
          color: accountColor,
          attempt: attempt.current,
        });
      }

      notifySuccess(isEditing ? "Cuenta actualizada" : "Cuenta creada");
      discard.leaveAfterSave(() => navigation.goBack());
    } catch (error) {
      console.error("Error al guardar la cuenta:", error);
      if (error instanceof UnconfirmedWriteError) {
        setUnconfirmed(true);
        AppDialog.alert("Cambio sin confirmar", error.message);
        return;
      }
      AppDialog.alert("No se guardó la cuenta", "Revisa tu conexión e inténtalo de nuevo.");
    }
  };

  return (
    <FinanceFormScaffold
      scroll
      footer={<AppButton title={isEditing ? "Guardar cambios" : "Crear cuenta"} onPress={handleSave} disabled={!canWrite} loading={isSaving} />}
    >
      {discard.dialog}
      <ScreenBackHeader title={isEditing ? "Editar cuenta" : "Crear cuenta"} onBack={() => navigation.goBack()} />
      <AmountField
        label={isEditing ? "Saldo inicial" : "Saldo de hoy"}
        appearance="hero"
        amountMinor={amountMinor}
        currency={currency}
        onChangeAmount={setAmountMinor}
        // Con nombre y tipo puestos, solo falta el saldo.
        autoFocus={!!preset}
        error={!!amountError}
        errorText={amountError}
      />
      <PlanFormGroup title="Datos de la cuenta">
        {isEditing ? (
          <View>
            <Typography.LabelMedium styles={{ color: color.textSecondary, marginBottom: spacing[8] }}>
              Tipo
            </Typography.LabelMedium>
            <Typography.BodyLarge>
              {ACCOUNT_TYPE_OPTIONS.find((option) => option.value === type)?.label}
            </Typography.BodyLarge>
          </View>
        ) : (
          <SelectField
            label="Tipo de cuenta"
            value={type}
            options={ACCOUNT_TYPE_OPTIONS}
            onChange={(value) => setType(value as AccountType)}
            // La cuenta quizá ya existe, y el tipo no cambia después de crearla.
            disabled={unconfirmed}
          />
        )}

        <TextField
          label="Nombre de la cuenta"
          placeholder="Ejemplo: Bancolombia"
          value={name}
          onChangeText={setName}
          maxLength={30}
          error={!!nameError}
          errorText={nameError}
        />

        <View>
          <Typography.LabelMedium styles={{ color: color.textSecondary, marginBottom: spacing[8] }}>
            Color
          </Typography.LabelMedium>
          <View style={styles.paletteRow}>
            {COLOR_PALETTE.map((paletteColor) => (
              <Pressable
                key={paletteColor}
                accessibilityRole="button"
                accessibilityLabel={`Color: ${colorName(paletteColor)}`}
                accessibilityState={{ selected: accountColor === paletteColor }}
                onPress={() => setAccountColor(paletteColor)}
                style={({ pressed }) => [styles.swatchControl, accountColor === paletteColor && styles.swatchSelected, pressed && styles.pressed]}
              >
                <View style={[styles.swatch, { backgroundColor: paletteColor }]}>
                  {accountColor === paletteColor ? <MaterialIcons name="check" size={16} color={color.onBrand} importantForAccessibility="no" /> : null}
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        <AppSwitch label="Sumar al saldo total" value={includeInTotal} onValueChange={setIncludeInTotal} />
      </PlanFormGroup>

    </FinanceFormScaffold>
  );
};

export default CreateAccount;

const styles = StyleSheet.create({
  paletteRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[12],
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchSelected: {
    borderColor: color.brand,
  },
  swatchControl: { width: 48, height: 48, borderWidth: 1, borderColor: color.border, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.65 },
});
