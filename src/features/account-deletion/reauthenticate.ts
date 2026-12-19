import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin";
import { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth } from "@/src/database";

export type DeletionCredential = { provider: "password"; password: string } | { provider: "google.com" };

export async function reauthenticateForDeletion(uid: string, input: DeletionCredential): Promise<boolean> {
  const user = auth.currentUser;
  if (user?.uid !== uid || !user.providerData.some(({ providerId }) => providerId === input.provider)) {
    throw new Error("Vuelve a iniciar sesión con la cuenta que quieres eliminar.");
  }

  if (input.provider === "password") {
    if (!user.email) throw new Error("La cuenta no tiene un correo vinculado.");
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, input.password));
  } else {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) return false;
      if (!response.data.idToken) throw new Error("Google no pudo verificar tu identidad.");
      await reauthenticateWithCredential(user, GoogleAuthProvider.credential(response.data.idToken));
    } catch (error) {
      if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return false;
      throw error;
    }
  }

  if (auth.currentUser?.uid !== uid) throw new Error("La sesión cambió. Vuelve a abrir la vista previa.");
  await user.getIdToken(true);
  return true;
}
