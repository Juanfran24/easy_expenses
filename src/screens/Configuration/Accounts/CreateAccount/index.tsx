import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import ScreenScaffold from "@/src/components/ScreenScaffold";
import AppTopBar from "@/src/components/AppTopBar";
import { AppButton } from "@/src/components/AppButton";
import { TextField } from "@/src/components/TextField";
import { AmountField } from "@/src/components/AmountField";
import { SelectField } from "@/src/components/SelectField";
import Typography from "@/src/components/Typography";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import { RootStackParamList } from "@/src/navigation";
import { AccountType } from "@/src/models/Account";
import { isSafeBalanceMinor } from "@/src/domain/money";
import { ACCOUNT_TYPE_OPTIONS, useAccounts, useCreateAccount, useUpdateAccount } from "@/src/features/accounts";
import { useUserSpaces } from "@/src/features/spaces";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";
import { color } from "@/src/shared/theme/colors";
import { formFieldGap, spacing } from "@/src/shared/theme/spacing";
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

const CreateAccount = () => {
  const navigation = Navigation();
  const route = useRoute<CreateAccountRouteProp>();
  const editingAccount = route.params?.account;
  const isEditing = !!editingAccount;

  // ADR-0004: la moneda de una cuenta siempre es la del espacio activo, sin
  // selector propio.
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const currency =
    userSpaces?.find((entry) => entry.space.id === activeSpaceId)?.space.baseCurrency ?? "COP";

  const { data: accounts = [] } = useAccounts();
  const createAccountMutation = useCreateAccount();
  const updateAccountMutation = useUpdateAccount();
  const isSaving = createAccountMutation.isPending || updateAccountMutation.isPending;

  const [type, setType] = useState<AccountType>(editingAccount?.type ?? "cash");
  const [name, setName] = useState(editingAccount?.name ?? "");
  const [amountMinor, setAmountMinor] = useState<number | null>(editingAccount?.openingBalanceMinor ?? 0);
  const [accountColor, setAccountColor] = useState(editingAccount?.color ?? COLOR_PALETTE[0]);
  const [includeInTotal, setIncludeInTotal] = useState(editingAccount?.includeInTotal ?? true);
  const [nameError, setNameError] = useState<string | undefined>();
  const [amountError, setAmountError] = useState<string | undefined>();

  const handleSave = async () => {
    let hasError = false;
    if (!name.trim()) {
      setNameError("El nombre de la cuenta es obligatorio");
      hasError = true;
    } else {
      setNameError(undefined);
    }

    if (amountMinor === null || !isSafeBalanceMinor(amountMinor)) {
      setAmountError("El saldo inicial debe ser un valor válido, mayor o igual a cero");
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
        Alert.alert("Éxito", `Cuenta ${name} actualizada correctamente`);
      } else {
        await createAccountMutation.mutateAsync({
          name,
          type,
          currency,
          openingBalanceMinor: amountMinor as number,
          includeInTotal,
          sortOrder: accounts.length,
          color: accountColor,
        });
        Alert.alert("Éxito", `Cuenta ${name} creada correctamente`);
      }

      navigation.goBack();
    } catch (error) {
      console.error("Error al guardar la cuenta:", error);
      Alert.alert("Error", "No se pudo guardar la cuenta");
    }
  };

  return (
    <ScreenScaffold scroll>
      <AppTopBar title={isEditing ? "Editar cuenta" : "Crear cuenta"} onBack={() => navigation.goBack()} />

      <View style={{ marginTop: spacing[16], marginBottom: spacing[32], gap: formFieldGap }}>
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

        <AmountField
          label="Saldo inicial"
          amountMinor={amountMinor}
          currency={currency}
          onChangeAmount={setAmountMinor}
          error={!!amountError}
          errorText={amountError}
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
                accessibilityLabel={`Color ${paletteColor}`}
                accessibilityState={{ selected: accountColor === paletteColor }}
                onPress={() => setAccountColor(paletteColor)}
                style={accountColor === paletteColor ? styles.swatchSelected : undefined}
              >
                <View style={[styles.swatch, { backgroundColor: paletteColor }]} />
              </Pressable>
            ))}
          </View>
        </View>

        <AppSwitch label="Incluir en el total del espacio" value={includeInTotal} onValueChange={setIncludeInTotal} />
      </View>

      <View style={{ marginBottom: spacing[32] }}>
        <AppButton
          title={isEditing ? "Guardar cambios" : "Crear cuenta"}
          onPress={handleSave}
          loading={isSaving}
        />
      </View>
    </ScreenScaffold>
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
  },
  swatchSelected: {
    borderWidth: 2,
    borderColor: color.brand,
    borderRadius: radius.full + 2,
    padding: 2,
  },
});
