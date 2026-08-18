import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import Typography from "@/src/components/Typography";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import colors from "@/src/constants/colors";
import { FlexBox } from "@/src/components/FlexBox";
import Divider from "@/src/components/Divider";
import AlertModal from "@/src/components/AlertModal";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";

const ResetPassword = () => {
  const navigation = useAuthNavigation();
  const { handleResetPassword, error: contextError } = useAuth();
  const [email, setEmail] = useState("");
  const [showAlert, setShowAlert] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordReset = async () => {
    if (!email) {
      setError("Por favor, ingrese su correo electrónico");
      return;
    }

    setError(null);
    try {
      await handleResetPassword(email);
      setShowAlert(true);
    } catch {
      // El mensaje mapeado ya queda en `contextError` (AuthProvider); no se
      // sobreescribe aquí para no perder el detalle (correo inexistente,
      // formato inválido, sin conexión).
    }
  };

  return (
    <View style={styles.container}>
      <FlexBox style={{ gap: 40 }}>
        <Typography.H3>
          Recuperar contraseña
        </Typography.H3>
        <FlexBox style={{ width: "100%", gap: 20 }}>
          <AppTextInput
            label="Correo electrónico"
            placeholder="ejemplo@correo.com"
            value={email}
            onChangeText={setEmail}
            type="email"
            autoCapitalize="none"
          />
          {(error || contextError) && (
            <Typography.P3.Regular styles={{ color: colors.error.main }}>
              {error || contextError}
            </Typography.P3.Regular>
          )}
        </FlexBox>
        <FlexBox style={{ width: "100%", gap: 16 }}>
          <AppButton
            title="Enviar a correo"
            variant="primary"
            onPress={handlePasswordReset}
          />
          <Divider style={{ marginHorizontal: 0, marginVertical: 0 }} />
          <AppButton
            title="Volver a iniciar sesión"
            variant="secondary"
            onPress={() => navigation.navigate("Login")}
          />
        </FlexBox>
      </FlexBox>

      <AlertModal
        visible={showAlert}
        type="success"
        titleMessage="Te hemos enviado el correo"
        textMessage="Ingresa a tu correo para crear tu nueva contraseña"
        onDismiss={() => {
          setShowAlert(false);
          navigation.navigate("Login");
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
});

export default ResetPassword;