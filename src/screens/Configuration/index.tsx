import { AppButton } from "@/src/components/AppButton";
import { FlexBetween } from "@/src/components/FlexBox/FlexBetween";
import AppSelect from "@/src/components/Inputs/AppSelect";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { auth } from "@/src/database";
import { useUserSpaces } from "@/src/features/spaces";
import { useNotificationPermission } from "@/src/features/notifications/hooks/useNotificationPermission";
import { useStore } from "@/src/store";
import { Navigation } from "@/src/utils";
import { MaterialIcons } from "@expo/vector-icons";
import { updateProfile, User } from "firebase/auth";
import React, { useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";

// ADR-0005: tipos de Space tal como los define el plan §9. Household/group
// con más de un miembro llegan en PR-11; aquí solo se usa para el label.
const SPACE_TYPE_LABELS: Record<string, string> = {
  personal: "Personal",
  household: "Hogar",
  group: "Grupo",
};

const Configuration = () => {
  const { user, handleLogout } = useAuth();
  const { displayName, email: userEmail } = user as User;
  const [username, setUsername] = useState<string>(displayName || "");
  const [email, setEmail] = useState<string>(userEmail || "");
  const navigation = Navigation();
  const { data: notificationPermission } = useNotificationPermission();

  // S-04.3: encabezado mínimo con el espacio activo (anexo §4.3/§8.8), sin
  // el bottom sheet de U-04.4 — hoy solo existe el espacio personal y esa
  // sesión todavía no corre (depende de los tokens de U-04.1). Reutiliza
  // AppSelect, el único selector-por-modal ya existente en la app.
  const activeSpaceId = useStore((state) => state.activeSpaceId);
  const setActiveSpaceId = useStore((state) => state.setActiveSpaceId);
  const { data: userSpaces } = useUserSpaces();
  const activeSpace = userSpaces?.find(
    (entry) => entry.space.id === activeSpaceId
  )?.space;
  const spaceItems = (userSpaces ?? []).map(({ space, role }) => ({
    label: `${space.name} · ${SPACE_TYPE_LABELS[space.type] ?? space.type}${
      role !== "owner" ? ` (${role})` : ""
    }`,
    value: space.id,
  }));

  const handleOpenCategories = () => {
    navigation.navigate("CategoryManagement");
  };

  const handleOpenAccounts = () => {
    navigation.navigate("Accounts");
  };

  const handleLogoutPress = () => {
    Alert.alert("Cerrar sesión", "¿Seguro que quieres cerrar sesión?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar sesión", onPress: () => handleLogout() },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Eliminar cuenta",
      "Esta función todavía no está disponible. Llegará más adelante, junto con la eliminación completa de tus datos.",
      [{ text: "Entendido" }]
    );
  };

  const handleEditUser = async (field: string) => {
    if (field === "username") {
      if (auth.currentUser) {
        return await updateProfile(auth.currentUser, {
          displayName: username,
        });
      }
    }
    // if (auth.currentUser) {
    //   try {
    //     await updateEmail(auth.currentUser, email);
    //   } catch (error) {
    //     console.log(error);
    //   }
    // }
  };

  return (
    <ScrollView style={styles.viewContainer} contentContainerStyle={{ paddingBottom: 40 }}>
      <Typography.H5.SemiBold styles={{ marginTop: 24 }}>Espacio</Typography.H5.SemiBold>
      <View style={{ marginTop: 12 }}>
        <AppSelect
          label="Espacio activo"
          value={activeSpaceId}
          onValueChange={setActiveSpaceId}
          items={spaceItems}
          placeholder={spaceItems.length === 0 ? "Cargando…" : "Selecciona un espacio"}
          helperText={
            activeSpace ? `Zona horaria: ${activeSpace.timezone}` : undefined
          }
        />
      </View>

      <Typography.H5.SemiBold styles={{ marginTop: 36 }}>Cuentas</Typography.H5.SemiBold>
      <TouchableOpacity onPressIn={handleOpenAccounts}>
        <FlexBetween style={styles.cardCreateCategory}>
          <FlexBetween style={{ gap: 8 }}>
            <MaterialIcons
              name="account-balance-wallet"
              size={24}
              color={colors.textsAndIcons.main}
            />
            <Typography.H6.SemiBold>Gestionar cuentas</Typography.H6.SemiBold>
          </FlexBetween>
          <MaterialIcons
            name="keyboard-arrow-right"
            size={30}
            color={colors.primary.main}
          />
        </FlexBetween>
      </TouchableOpacity>

      <Typography.H5.SemiBold styles={{ marginTop: 36 }}>Categorías</Typography.H5.SemiBold>
      <TouchableOpacity onPressIn={handleOpenCategories}>
        <FlexBetween style={styles.cardCreateCategory}>
          <FlexBetween style={{ gap: 8 }}>
            <MaterialIcons
              name="category"
              size={24}
              color={colors.textsAndIcons.main}
            />
            <Typography.H6.SemiBold>Gestionar categorías</Typography.H6.SemiBold>
          </FlexBetween>
          <MaterialIcons
            name="keyboard-arrow-right"
            size={30}
            color={colors.primary.main}
          />
        </FlexBetween>
      </TouchableOpacity>

      <View style={{ marginTop: 36 }}>
        <AppSelect
          label="Moneda predeterminada"
          value={activeSpace?.baseCurrency ?? "COP"}
          onValueChange={() => {}}
          placeholder="Selecciona una opción"
          items={[
            { label: "Peso Colombiano (COP)", value: "COP" },
            { label: "Dólar estadounidense (USD)", value: "USD" },
            { label: "Euro (EUR)", value: "EUR" },
          ]}
          disabled
          helperText="Se fija al crear el espacio (ADR-0005) y no se puede editar."
        />
      </View>

      <View style={{ marginTop: 36, gap: 12 }}>
        <Typography.H5.SemiBold>Notificaciones</Typography.H5.SemiBold>
        <Typography.P2.Regular>
          {notificationPermission?.status === "granted"
            ? "Activadas"
            : notificationPermission?.status === "denied"
              ? "Desactivadas"
              : "No solicitadas todavía"}
        </Typography.P2.Regular>
        {notificationPermission?.status === "denied" ? (
          <AppButton
            variant="text"
            textAndIconColor={colors.textsAndIcons.main}
            title="Abrir Ajustes"
            nameIcon="settings"
            onPress={() => Linking.openSettings()}
          />
        ) : null}
      </View>

      <View style={{ marginTop: 36, gap: 24 }}>
        <Typography.H5.SemiBold>Cuenta de usuario</Typography.H5.SemiBold>
        <AppTextInput
          label="Nombre de usuario"
          value={username}
          onChangeText={(text) => setUsername(text)}
          placeholder="Escribe tu nombre de usuario"
          onEndEditing={() => handleEditUser("username")}
        />
        <AppTextInput
          label="Correo electrónico"
          value={email}
          onChangeText={(text) => setEmail(text)}
          placeholder="Escribe tu correo electrónico"
          onEndEditing={() => handleEditUser("email")}
          disabled
        />
        <View style={{ marginTop: 24 }}>
          <AppButton
            variant="text"
            textAndIconColor={colors.error.main}
            title="Eliminar cuenta"
            nameIcon="delete"
            onPress={handleDeleteAccount}
          />
        </View>
      </View>

      <View style={{ marginTop: 36, gap: 16 }}>
        <Typography.H5.SemiBold>Sesión</Typography.H5.SemiBold>
        <AppButton
          variant="text"
          textAndIconColor={colors.textsAndIcons.main}
          title="Cerrar sesión"
          nameIcon="logout"
          onPress={handleLogoutPress}
        />
      </View>
    </ScrollView>
  );
};

export default Configuration;

const styles = StyleSheet.create({
  viewContainer: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    paddingHorizontal: 24,
  },
  cardCreateCategory: {
    backgroundColor: colors.backgrounds.medium,
    borderRadius: 10,
    padding: 16,
    marginTop: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
