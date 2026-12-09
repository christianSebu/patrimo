"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { CleAccesErreur, optionsEnregistrement, retirerCle, verifierEnregistrement } from "@/lib/data/cles-acces";
import { effacerDefi, lireDefi, poserDefi } from "@/lib/defi-cookie";

// Toujours le compte de la session : enregistrer une clé exige d'être connecté.
async function email() {
  const e = (await auth())?.user?.email;
  if (!e) throw new CleAccesErreur("Non authentifié.");
  return e;
}

export async function optionsEnregistrementAction() {
  try {
    const options = await optionsEnregistrement(await email());
    await poserDefi(options.challenge);
    return { options };
  } catch (e) {
    if (e instanceof CleAccesErreur) return { erreur: e.message };
    throw e;
  }
}

export async function enregistrerCleAction(reponse: string, nom: string): Promise<{ erreur?: string }> {
  try {
    const defi = await lireDefi();
    if (!defi) return { erreur: "Délai dépassé : recommencez." };
    await verifierEnregistrement(await email(), JSON.parse(reponse), defi, nom);
    revalidatePath("/parametres");
    return {};
  } catch (e) {
    if (e instanceof CleAccesErreur) return { erreur: e.message };
    throw e;
  } finally {
    await effacerDefi();
  }
}

export async function retirerCleAction(id: string) {
  await retirerCle(await email(), id);
  revalidatePath("/parametres");
}
