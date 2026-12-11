"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { ImportImpossibleError } from "@/lib/data/import-releve";
import { annulerImportPositions, apercuImportPositions, importerPositions } from "@/lib/data/import-positions";
import { validerReglagesPositions } from "@/lib/import-csv/positions";

// Import CSV des positions (#50). Le texte du fichier et les réglages viennent
// du navigateur : taille et forme vérifiées ici.
const TAILLE_MAX = 2 * 1024 * 1024;

function entrees(texte: unknown, reglages: unknown) {
  if (typeof texte !== "string" || texte.length === 0) throw new ImportImpossibleError("Fichier vide.");
  if (texte.length > TAILLE_MAX) throw new ImportImpossibleError("Fichier trop volumineux (2 Mo au plus).");
  const r = validerReglagesPositions(reglages);
  if (!r) throw new ImportImpossibleError("Réglages d'import invalides (il faut au moins une colonne de cours ou de valeur).");
  return { texte, r };
}

async function avecMessage<T>(f: () => Promise<T>): Promise<{ ok: true; valeur: T } | { ok: false; erreur: string }> {
  try {
    return { ok: true, valeur: await f() };
  } catch (e) {
    if (e instanceof ImportImpossibleError) return { ok: false, erreur: e.message };
    throw e;
  }
}

const rafraichir = () => {
  revalidatePath("/comptes/[id]", "page");
  revalidatePath("/", "layout");
};

export async function apercuPositionsAction(accountId: string, texte: unknown, reglages: unknown, retirerAbsentes: boolean) {
  await exigerSession();
  return avecMessage(() => {
    const { texte: t, r } = entrees(texte, reglages);
    return apercuImportPositions(accountId, t, r, retirerAbsentes === true);
  });
}

export async function importerPositionsAction(accountId: string, texte: unknown, reglages: unknown, nomFichier: string, options: { retirerAbsentes: boolean; majSolde: boolean }) {
  await exigerSession();
  const resultat = await avecMessage(() => {
    const { texte: t, r } = entrees(texte, reglages);
    return importerPositions(accountId, t, r, String(nomFichier || "portefeuille.csv"), {
      retirerAbsentes: options?.retirerAbsentes === true,
      majSolde: options?.majSolde === true,
    });
  });
  rafraichir();
  return resultat;
}

export async function annulerImportPositionsAction(importId: string) {
  await exigerSession();
  const resultat = await avecMessage(() => annulerImportPositions(importId));
  rafraichir();
  return resultat;
}
