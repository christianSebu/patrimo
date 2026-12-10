"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { CategorieErreur, creerCategorie, deplacerCategorie, renommerCategorie } from "@/lib/data/categories";

export type EtatCategorie = { erreur?: string; ok?: boolean };

// Erreur prévue → message à l'écran ; menus de catégorisation, budget et
// graphe des flux se mettent à jour partout.
async function executer(f: () => Promise<void>): Promise<EtatCategorie> {
  await exigerSession();
  try {
    await f();
  } catch (e) {
    if (e instanceof CategorieErreur) return { erreur: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function creerCategorieAction(_etat: EtatCategorie, formData: FormData) {
  return executer(() => creerCategorie(formData.get("nom"), String(formData.get("parentId") ?? "")));
}

export async function renommerCategorieAction(id: string, _etat: EtatCategorie, formData: FormData) {
  return executer(() => renommerCategorie(id, formData.get("nom")));
}

export async function deplacerCategorieAction(id: string, _etat: EtatCategorie, formData: FormData) {
  return executer(() => deplacerCategorie(id, String(formData.get("parentId") ?? "")));
}
