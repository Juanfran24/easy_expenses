import React from "react";
import { View, StyleSheet, ScrollView, Alert } from "react-native";
import Typography from "@/src/components/Typography";
import { AppButton } from "@/src/components/AppButton";
import { AppTextInput } from "@/src/components/Inputs/AppTextInput";
import colors from "@/src/constants/colors";
import { FlexBox } from "@/src/components/FlexBox";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "@/src/context/AuthContext/useAuth";
import Divider from "@/src/components/Divider";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { AuthStackParamList } from "@/src/navigation/auth";
import { FirebaseError } from "firebase/app";

type RegisterScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList>;

const Register = () => {
  const navigation = useNavigation<RegisterScreenNavigationProp>();
  const { handleRegister, handleGoogleLogin, error: contextError } = useAuth();
  const [username, setUsername] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);  const onRegister = async () => {
    setError(null);
    
    if (!username.trim()) {
      setError("El nombre de usuario es requerido");
      return;
    }
    if (!email.trim()) {
      setError("El correo electrónico es requerido");
      return;
    }
    if (!password.trim()) {
      setError("La contraseña es requerida");
      return;
    }    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }
      try {
      // Primero realizamos el registro
      await handleRegister(email, password, username);
      
      // Después mostramos la alerta y esperamos que el usuario confirme
      // El sistema ya estableció unverifiedEmail en el AuthContext
      Alert.alert(
        "Verificación requerida",
        `Te hemos enviado un correo a ${email}. Por favor, verifica tu cuenta haciendo clic en el enlace antes de iniciar sesión.`,
        [
          { 
            text: "Entendido", 
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: "Login" }],
              });
            }
          }
        ],
        { cancelable: false } // Previene que se cierre sin presionar el botón
      );
      
    } catch (err) {
      const code = err instanceof FirebaseError ? err.code : undefined;
      const message = err instanceof Error ? err.message : undefined;
      if (code === "auth/email-already-in-use" ||
          (message && message.includes("ya está registrado"))) {
        setError("Este correo ya está registrado");
      } else if (code === "auth/weak-password") {
        setError("La contraseña es demasiado débil. Debe tener al menos 6 caracteres.");
      } else if (code === "auth/invalid-email") {
        setError("El formato del correo electrónico es inválido.");
      } else if (code === "auth/network-request-failed") {
        setError("Sin conexión. Verifica tu internet e inténtalo de nuevo");
      } else {
        setError("Error al registrar el usuario: " + (message || "Error desconocido"));
      }
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        style={{ flex: 1, marginVertical: 40 }}
      >
        <FlexBox style={{ gap: 40 }}>
          <Typography.H2 styles={styles.heading}>Registro</Typography.H2>
          <FlexBox style={{ width: "100%", gap: 20 }}>
            <AppTextInput
              label="Nombre de usuario"
              placeholder="Ingresa tu nombre"
              value={username}
              onChangeText={setUsername}
            />
            <AppTextInput
              label="Correo electrónico"
              placeholder="ejemplo@correo.com"
              value={email}
              onChangeText={setEmail}
              type="email"
            />
            <AppTextInput
              label="Contraseña"
              placeholder="Ingresar"
              value={password}
              onChangeText={setPassword}
              type="password"
              helperText="Debe tener al menos 6 caracteres"
            />
            <AppTextInput
              label="Confirma contraseña"
              placeholder="Ingresar"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              type="password"
            />
            {(error || contextError) && (
              <Typography.P3.Regular styles={{ color: colors.error.main }}>
                {error || contextError}
              </Typography.P3.Regular>
            )}
          </FlexBox>
          <FlexBox style={{ width: "100%", gap: 16 }}>
            <AppButton
              title="Registrarse"
              variant="contained"
              onPress={onRegister}
            />

            <Divider style={{ marginHorizontal: 0, marginVertical: 0 }} />
            <AppButton
              title="Ya tengo cuenta"
              variant="outlined"
              onPress={() => {
                navigation.navigate("Login");
              }}
            />
            <AppButton
              title="Continuar con Google"
              variant="outlined"
              onPress={() => handleGoogleLogin(true)}
            />
          </FlexBox>
        </FlexBox>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgrounds.base,
    paddingHorizontal: 20,
  },
  heading: {
    fontWeight: "bold",
    color: colors.textsAndIcons.main,
  },
});

export default Register;
