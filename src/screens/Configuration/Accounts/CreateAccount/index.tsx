import { AppButton } from "@/src/components/AppButton";
import { FlexBox } from "@/src/components/FlexBox";
import AppRadio from "@/src/components/Inputs/AppRadio";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import AppSwitch from "@/src/components/Inputs/AppSwitch";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { formatMoney, isSafeBalanceMinor, parseMoneyInput } from "@/src/domain/money";
import { useAccounts, useCreateAccount, useUpdateAccount } from "@/src/features/accounts";
import { useUserSpaces } from "@/src/features/spaces";
import { useStore } from "@/src/store";
import { AccountType } from "@/src/models/Account";
import { Navigation } from "@/src/utils";
import { MaterialIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { RootStackParamList } from "@/src/navigation";

type CreateAccountRouteProp = RouteProp<RootStackParamList, "CreateAccount">;

const ACCOUNT_TYPE_OPTIONS: { label: string; value: AccountType }[] = [
  { label: "Efectivo", value: "cash" },
  { label: "Cuenta bancaria", value: "checking" },
  { label: "Ahorro", value: "savings" },
  { label: "Billetera digital", value: "wallet" },
];

// Misma paleta que CreateCategory (deuda ya señalada en U-00.2/§6.4: dos
// copias divergentes entre esa pantalla y store/DEFAULT_CATEGORIES).
// Unificarla es alcance de U-02.3, no de esta ficha — una tercera copia no
// empeora la naturaleza del problema, solo lo deja igual de visible.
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
  // selector propio. Primer formulario que usa domain/money end-to-end
  // (formatMoney/parseMoneyInput/isSafeBalanceMinor) — S-04.1 lo dejó sin
  // consumidor a propósito hasta que existiera Space (S-04.3) y Accounts
  // (esta sesión).
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const currency =
    userSpaces?.find((entry) => entry.space.id === activeSpaceId)?.space.baseCurrency ?? "COP";

  const { data: accounts = [] } = useAccounts();
  const createAccountMutation = useCreateAccount();
  const updateAccountMutation = useUpdateAccount();

  const [type, setType] = useState<AccountType>(editingAccount?.type ?? "cash");
  const [name, setName] = useState(editingAccount?.name ?? "");
  const [amountText, setAmountText] = useState(() =>
    formatMoney(editingAccount?.openingBalanceMinor ?? 0, currency)
  );
  const [color, setColor] = useState(editingAccount?.color ?? COLOR_PALETTE[0]);
  const [includeInTotal, setIncludeInTotal] = useState(
    editingAccount?.includeInTotal ?? true
  );

  // Reformatea en cada tecla (mismo patrón que el `transformToCurrency`
  // legado de Transactions, aplicado aquí sobre domain/money): el campo
  // siempre muestra el valor canónico ya formateado, nunca lo que el
  // usuario tecleó tal cual, y solo `parseMoneyInput` vuelve a convertirlo
  // a `amountMinor` — nunca se persiste el string formateado (plan §9.1).
  const handleAmountChange = (text: string) => {
    const parsed = parseMoneyInput(text, currency);
    setAmountText(Number.isNaN(parsed) ? "" : formatMoney(parsed, currency));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "El nombre de la cuenta es obligatorio");
      return;
    }

    const openingBalanceMinor = parseMoneyInput(amountText, currency);
    if (!isSafeBalanceMinor(openingBalanceMinor)) {
      Alert.alert(
        "Error",
        "El saldo inicial debe ser un valor válido, mayor o igual a cero"
      );
      return;
    }

    try {
      if (isEditing && editingAccount) {
        await updateAccountMutation.mutateAsync({
          accountId: editingAccount.id,
          patch: { name, color, openingBalanceMinor, includeInTotal },
        });
        Alert.alert("Éxito", `Cuenta ${name} actualizada correctamente`);
      } else {
        await createAccountMutation.mutateAsync({
          name,
          type,
          currency,
          openingBalanceMinor,
          includeInTotal,
          sortOrder: accounts.length,
          color,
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
    <ScrollView style={styles.viewContainer}>
      <View style={styles.backButtonAndTitle}>
        <TouchableOpacity
          onPressIn={() => navigation.goBack()}
          style={{ marginLeft: 3, padding: 10 }}
        >
          <MaterialIcons
            name="arrow-back-ios"
            size={18}
            color={colors.textsAndIcons.main}
          />
        </TouchableOpacity>
        <Typography.H5.SemiBold>
          {isEditing ? "Editar cuenta" : "Crear cuenta"}
        </Typography.H5.SemiBold>
      </View>

      {isEditing ? (
        <View style={{ marginTop: 8 }}>
          <Typography.H6.Regular
            styles={{ color: colors.textsAndIcons.inputsLabel, marginBottom: 6 }}
          >
            Tipo
          </Typography.H6.Regular>
          <Typography.H6.Regular>
            {ACCOUNT_TYPE_OPTIONS.find((option) => option.value === type)?.label}
          </Typography.H6.Regular>
        </View>
      ) : (
        <AppRadio
          label="Tipo de cuenta"
          value={type}
          onValueChange={(value) => setType(value as AccountType)}
          items={ACCOUNT_TYPE_OPTIONS}
        />
      )}

      <View style={{ marginTop: 24 }}>
        <AppTextInput
          label="Nombre de la cuenta"
          placeholder="Ejemplo: Bancolombia"
          value={name}
          onChangeText={setName}
          maxLength={30}
        />
      </View>

      <View style={{ marginTop: 24, marginBottom: 36 }}>
        <AppTextInput
          label="Saldo inicial"
          placeholder={formatMoney(0, currency)}
          value={amountText}
          type="number"
          onChangeText={handleAmountChange}
        />
      </View>

      <Typography.H5.SemiBold>Seleccionar color</Typography.H5.SemiBold>
      <FlexBox style={styles.containerCircleColor}>
        {COLOR_PALETTE.map((paletteColor) => (
          <TouchableOpacity
            key={paletteColor}
            accessibilityRole="button"
            accessibilityLabel={`Color ${paletteColor}`}
            onPress={() => setColor(paletteColor)}
            style={color === paletteColor ? styles.selectedColorContainer : null}
          >
            <View style={[styles.circleColor, { backgroundColor: paletteColor }]} />
          </TouchableOpacity>
        ))}
      </FlexBox>

      <View style={{ marginTop: 24, marginBottom: 36 }}>
        <AppSwitch
          label="Incluir en el total del espacio"
          value={includeInTotal}
          onValueChange={setIncludeInTotal}
        />
      </View>

      <View style={{ marginBottom: 30 }}>
        <AppButton
          title={isEditing ? "Guardar cambios" : "Crear cuenta"}
          variant="contained"
          onPress={handleSave}
        />
      </View>
    </ScrollView>
  );
};

export default CreateAccount;

const styles = StyleSheet.create({
  viewContainer: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    paddingHorizontal: 24,
  },
  backButtonAndTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
    marginBottom: 36,
  },
  containerCircleColor: {
    flexDirection: "row",
    marginTop: 24,
    gap: 15,
    marginBottom: 36,
  },
  circleColor: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  selectedColorContainer: {
    borderWidth: 2,
    borderColor: colors.primary.main,
    borderRadius: 14,
    padding: 2,
  },
});
