import React, { useState } from "react";
import { FlexBox } from "@/src/components/FlexBox";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import Typography from "@/src/components/Typography";
import colors from "@/src/constants/colors";
import { AppButton } from "@/src/components/AppButton";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import Divider from "@/src/components/Divider";
import { TouchableOpacity } from "react-native";
import { useAuthNavigation } from "@/src/navigation/auth/useAuthNavigation";
import { FirebaseError } from "firebase/app";
import { MaterialIcons } from "@expo/vector-icons";

const Login = () => {
  const navigation = useAuthNavigation();
  const {
    handleLogin,
    handleGoogleLogin,
    unverifiedEmail,
    error: contextError,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const onLogin = async () => {
    setError(null);
    try {
      if (!email || !password) {
        setError("Por favor, complete todos los campos");
        return;
      }
      await handleLogin(email, password);
    } catch (err) {
      if (err instanceof Error) {
        const code = err instanceof FirebaseError ? err.code : undefined;
        if (
          code === "auth/email-not-verified" ||
          err.message.includes("email-not-verified") ||
          err.message.includes("verifica tu correo")
        ) {
          setError("Por favor, verifica tu correo electrónico antes de iniciar sesión");
        } else if (code === "auth/invalid-email" || err.message.includes("auth/invalid-email")) {
          setError("Correo electrónico inválido");
        } else if (code === "auth/user-not-found" || err.message.includes("auth/user-not-found")) {
          setError("Usuario no encontrado");
        } else if (code === "auth/network-request-failed") {
          setError("Sin conexión. Verifica tu internet e inténtalo de nuevo");
        } else {
          setError("Error al iniciar sesión. Por favor, intente nuevamente");
        }
      }
    }
  };

  return (
    <FlexBox
      style={{
        backgroundColor: colors.backgrounds.base,
        flex: 1,
        paddingHorizontal: 20,
        justifyContent: "center",
      }}
    >
      <FlexBox style={{ gap: 40 }}>
        <Typography.H2>Iniciar sesión</Typography.H2>
        <FlexBox style={{ width: "100%", gap: 20 }}>
          <AppTextInput
            label="Correo electrónico"
            placeholder="ejemplo@correo.com"
            type="email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
          />
          <AppTextInput
            label="Contraseña"
            placeholder="Ingresar"
            type="password"
            value={password}
            onChangeText={setPassword}
          />
          {(error || contextError) && (
            <Typography.P3.Regular styles={{ color: colors.error.main }}>
              {error || contextError}
            </Typography.P3.Regular>
          )}
        </FlexBox>
        {unverifiedEmail && (
          <FlexBox
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: colors.backgrounds.light,
              borderRadius: 8,
              padding: 12,
            }}
          >
            <MaterialIcons name="mail-outline" size={20} color={colors.textsAndIcons.dark} />
            <FlexBox style={{ flex: 1 }}>
              <Typography.P4.Regular styles={{ color: colors.textsAndIcons.dark }}>
                {`Te enviamos un correo de verificación a ${unverifiedEmail}. Revísalo antes de iniciar sesión.`}
              </Typography.P4.Regular>
            </FlexBox>
          </FlexBox>
        )}
        <TouchableOpacity
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          onPress={() => {
            navigation.navigate("ResetPassword");
          }}
        >
          <Typography.P3.Underline
            styles={{ textAlign: "right", color: colors.primary.main }}
          >
            ¿Olvidaste tu contraseña?
          </Typography.P3.Underline>
        </TouchableOpacity>
        <FlexBox style={{ width: "100%", gap: 16 }}>
          <AppButton
            title="Iniciar sesión"
            variant="contained"
            onPress={onLogin}
          />
          <Divider style={{ marginHorizontal: 0, marginVertical: 0 }} />
          <AppButton
            title="Registrarse"
            variant="outlined"
            onPress={() => navigation.navigate("Register")}
          />
          <AppButton
            title="Continuar con Google"
            variant="outlined"
            onPress={() => handleGoogleLogin()}
          />
        </FlexBox>
      </FlexBox>
    </FlexBox>
  );
};

export default Login;
