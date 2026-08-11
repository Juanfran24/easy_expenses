import { AppButton } from "@/src/components/AppButton";
import { FlexBetween } from "@/src/components/FlexBox/FlexBetween";
import AppSelect from "@/src/components/Inputs/AppSelect";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { auth } from "@/src/database";
import { Navigation } from "@/src/utils";
import { MaterialIcons } from "@expo/vector-icons";
import { updateProfile, User } from "firebase/auth";
import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";

const Configuration = () => {
  const { user, handleLogout } = useAuth();
  const { displayName, email: userEmail } = user as User;
  const [currentCurrency, setCurrentCurrency] = useState<string>("COP");
  const [username, setUsername] = useState<string>(displayName || "");
  const [email, setEmail] = useState<string>(userEmail || "");
  const navigation = Navigation();

  const handleOpenCategories = () => {
    navigation.navigate("CategoryManagement");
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
      <Typography.H5.SemiBold styles={{ marginTop: 24 }}>Categorías</Typography.H5.SemiBold>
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
          value={currentCurrency}
          onValueChange={(itemValue) => setCurrentCurrency(itemValue)}
          placeholder="Selecciona una opción"
          items={[
            { label: "Peso Colombiano (COP)", value: "COP" },
            { label: "Dólar estadounidense (USD)", value: "USD" },
            { label: "Euro (EUR)", value: "EUR" },
          ]}
          disabled
          helperText="Todavía no se puede cambiar; se definirá por espacio en una próxima actualización."
        />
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
            variant="text-icon"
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
          variant="text-icon"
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
