"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import { optionsConnexion, CleAccesErreur } from "@/lib/data/cles-acces";
import { effacerDefi, poserDefi } from "@/lib/defi-cookie";

export async function optionsConnexionAction() {
  try {
    const options = await optionsConnexion();
    await poserDefi(options.challenge);
    return { options };
  } catch (e) {
    if (e instanceof CleAccesErreur) return { erreur: e.message };
    throw e;
  }
}

// La vérification a lieu dans le fournisseur « cle-acces » d'Auth.js ; le
// défi est effacé ensuite, que la connexion réussisse ou non.
export async function connexionCleAction(reponse: string, callbackUrl: string): Promise<{ erreur?: string }> {
  try {
    await signIn("cle-acces", { reponse, redirectTo: callbackUrl || "/tableau-de-bord" });
    return {};
  } catch (error) {
    if (error instanceof AuthError) return { erreur: "Clé d'accès non reconnue. Utilisez le mot de passe, ou réenregistrez cet appareil." };
    throw error;
  } finally {
    await effacerDefi();
  }
}
