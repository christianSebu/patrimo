"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { annulerImport, apercuImport, importerReleve, ImportImpossibleError } from "@/lib/data/import-releve";
import { validerReglages } from "@/lib/import-csv/reglages";

// Import CSV des relevés (#37). Le texte du fichier et les réglages viennent
// du navigateur : taille et forme vérifiées ici.
const TAILLE_MAX = 2 * 1024 * 1024;

function entrees(texte: unknown, reglages: unknown) {
  if (typeof texte !== "string" || texte.length === 0) throw new ImportImpossibleError("Fichier vide.");
  if (texte.length > TAILLE_MAX) throw new ImportImpossibleError("Fichier trop volumineux (2 Mo au plus).");
  const r = validerReglages(reglages);
  if (!r) throw new ImportImpossibleError("Réglages d'import invalides.");
  return { texte, r };
}

// Les erreurs prévues remontent en message (une exception serait masquée par Next en production).
async function avecMessage<T>(f: () => Promise<T>): Promise<{ ok: true; valeur: T } | { ok: false; erreur: string }> {
  try {
    return { ok: true, valeur: await f() };
  } catch (e) {
    if (e instanceof ImportImpossibleError) return { ok: false, erreur: e.message };
    throw e;
  }
}

export async function apercuImportAction(accountId: string, texte: unknown, reglages: unknown) {
  await exigerSession();
  return avecMessage(() => {
    const { texte: t, r } = entrees(texte, reglages);
    return apercuImport(accountId, t, r);
  });
}

export async function importerReleveAction(accountId: string, texte: unknown, reglages: unknown, nomFichier: string) {
  await exigerSession();
  const resultat = await avecMessage(() => {
    const { texte: t, r } = entrees(texte, reglages);
    return importerReleve(accountId, t, r, String(nomFichier || "releve.csv"));
  });
  revalidatePath("/comptes/[id]", "page");
  revalidatePath("/budget");
  revalidatePath("/");
  return resultat;
}

export async function annulerImportAction(importId: string) {
  await exigerSession();
  await annulerImport(importId);
  revalidatePath("/comptes/[id]", "page");
  revalidatePath("/budget");
  revalidatePath("/");
}
