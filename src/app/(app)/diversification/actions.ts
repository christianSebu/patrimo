"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { enregistrerSeuils, mettreAJourCompositions } from "@/lib/data/diversification";

export type EtatSeuils = { erreur?: string; ok?: boolean };

const CHAMPS = ["ligne", "bien", "etablissement", "immobilier", "nonLiquide"] as const;

// Seuils en % du patrimoine brut, entiers de 1 à 100.
export async function enregistrerSeuilsAction(_e: EtatSeuils, formData: FormData): Promise<EtatSeuils> {
  await exigerSession();
  const valeurs = CHAMPS.map((c) => Number(formData.get(c)));
  if (valeurs.some((v) => !Number.isInteger(v) || v < 1 || v > 100)) return { erreur: "Chaque seuil est un pourcentage entier entre 1 et 100." };
  const [ligne, bien, etablissement, immobilier, nonLiquide] = valeurs;
  await enregistrerSeuils({ ligne, bien, etablissement, immobilier, nonLiquide });
  revalidatePath("/diversification");
  return { ok: true };
}

// Bouton « Mettre à jour » : compositions des ETF et fonds lues sur Boursorama.
export async function mettreAJourCompositionsAction(): Promise<EtatSeuils> {
  await exigerSession();
  await mettreAJourCompositions(true);
  revalidatePath("/diversification");
  return { ok: true };
}
