"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { enregistrerPlafonds, copierMoisPrecedent } from "@/lib/data/budget";
import { periodeBudget, moisDecale } from "@/lib/budget-calcul";
import type { OwnerFilter } from "@/lib/data/dashboard";

const VUES: OwnerFilter[] = ["CONSOLIDE", "PERSONNEL", "PROFESSIONNEL"];

// Vue et mois viennent du formulaire : revalidés ici, jamais pris tels quels.
function lireCible(vue: string, moisParam: string) {
  if (!VUES.includes(vue as OwnerFilter)) throw new Error("Vue de budget inconnue.");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(moisParam)) throw new Error("Mois invalide.");
  return { vue: vue as OwnerFilter, mois: periodeBudget(moisParam, "mois").mois };
}

// Champ vide → null (plafond supprimé) ; sinon montant ≥ 0.
function lireMontant(valeur: FormDataEntryValue | null): number | null {
  const texte = String(valeur ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (texte === "") return null;
  const n = Number(texte);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Montant invalide : ${texte}`);
  return Math.round(n * 100) / 100;
}

export async function enregistrerPlafondsAction(vue: string, moisParam: string, formData: FormData) {
  await exigerSession();
  const cible = lireCible(vue, moisParam);
  const plafonds = [...formData.keys()]
    .filter((k) => k.startsWith("plafond_"))
    .map((k) => ({ categoryId: k.slice("plafond_".length), montant: lireMontant(formData.get(k)) }));
  await enregistrerPlafonds(cible.vue, cible.mois, plafonds, lireMontant(formData.get("revenuAttendu")));
  revalidatePath("/budget");
}

export async function copierMoisPrecedentAction(vue: string, moisParam: string) {
  await exigerSession();
  const cible = lireCible(vue, moisParam);
  await copierMoisPrecedent(cible.vue, cible.mois, moisDecale(cible.mois, -1));
  revalidatePath("/budget");
}
