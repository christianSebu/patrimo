"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn } from "@/lib/auth";

export type EtatConnexion = { etape?: "code"; erreur?: string };

// Connexion en deux temps si la double authentification est active : le
// formulaire garde email et mot de passe et renvoie le tout avec le code.
export async function signInWithPassword(_etat: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const callbackUrl = formData.get("callbackUrl");
  const redirectTo = typeof callbackUrl === "string" && callbackUrl ? callbackUrl : "/tableau-de-bord";
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      code: formData.get("code") ?? "",
      redirectTo,
    });
    return {};
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === "2fa_requis") return { etape: "code" };
    if (error instanceof CredentialsSignin && error.code === "2fa_invalide") return { etape: "code", erreur: "Code incorrect." };
    if (error instanceof CredentialsSignin && error.code === "2fa_bloque") {
      return { etape: "code", erreur: "Trop de codes incorrects : réessaie dans 15 minutes." };
    }
    if (error instanceof AuthError) return { erreur: "Email ou mot de passe incorrect." };
    throw error;
  }
}
