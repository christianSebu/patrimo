"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { limiteAtteinte } from "@/lib/limite-debit";
import { demanderReinitialisation, reinitialiserMotDePasse, ReinitialisationErreur } from "@/lib/data/reinitialisation";

export type EtatReinit = { envoye?: boolean; erreur?: string };

const TROP = "Trop de tentatives : réessayez dans 15 minutes.";

export async function demanderReinitialisationAction(_e: EtatReinit, formData: FormData): Promise<EtatReinit> {
  if (await limiteAtteinte(await headers())) return { erreur: TROP };
  await demanderReinitialisation(String(formData.get("email") ?? ""));
  return { envoye: true };
}

export async function reinitialiserAction(_e: EtatReinit, formData: FormData): Promise<EtatReinit> {
  if (await limiteAtteinte(await headers())) return { erreur: TROP };
  const motDePasse = String(formData.get("motDePasse") ?? "");
  if (motDePasse !== String(formData.get("confirmation") ?? "")) return { erreur: "La confirmation ne correspond pas." };
  try {
    await reinitialiserMotDePasse(String(formData.get("jeton") ?? ""), motDePasse);
  } catch (e) {
    if (e instanceof ReinitialisationErreur) return { erreur: e.message };
    throw e;
  }
  redirect("/connexion?reinitialise=1");
}
