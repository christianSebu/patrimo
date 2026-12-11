"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { limiteAtteinte } from "@/lib/limite-debit";
import { validerInstallation } from "@/lib/installation";
import { creerPremierCompte, installationOuverte, InstallationErreur } from "@/lib/data/installation";

export type EtatInstallation = { erreur?: string };

export async function installerAction(_e: EtatInstallation, formData: FormData): Promise<EtatInstallation> {
  if (await limiteAtteinte(await headers())) return { erreur: "Trop de tentatives : réessayez dans 15 minutes." };
  if (!(await installationOuverte())) return { erreur: "Installation déjà faite : connectez-vous." };
  const champ = (nom: string) => String(formData.get(nom) ?? "");
  const v = validerInstallation({ jeton: champ("jeton"), email: champ("email"), motDePasse: champ("motDePasse"), confirmation: champ("confirmation") });
  if (!v.ok) return { erreur: v.erreur };
  try {
    await creerPremierCompte(v.email, champ("motDePasse"));
  } catch (e) {
    if (e instanceof InstallationErreur) return { erreur: e.message };
    throw e;
  }
  redirect("/connexion?installe=1");
}
