import type { AccountType } from "@/generated/prisma/client";
import { estEpargneDePrecaution } from "@/lib/account-labels";
import type { Alerte } from "@/lib/alertes";
import { formatEUR } from "@/lib/format";
import { libelleVue } from "@/lib/vues";

// Épargne de précaution (#58) : combien de mois de dépenses les liquidités
// disponibles couvrent, comparé à un objectif. Logique pure.

export const MOIS_DEPENSES_PRECAUTION = 6;

const round2 = (n: number) => Math.round(n * 100) / 100;

// Le choix fait sur la fiche du compte l'emporte ; sinon, défaut selon le
// type (comptes courants et livrets oui, PEL/CEL et le reste non).
export function compteDansEpargnePrecaution(type: AccountType, choix: boolean | null): boolean {
  return choix ?? estEpargneDePrecaution(type);
}

// Divisé par le nombre de mois complets qui ont des opérations (6 au plus) :
// une installation récente n'affiche pas une couverture gonflée.
export function depensesMensuellesMoyennes(total: number, moisAvecDonnees: number): number {
  const mois = Math.min(moisAvecDonnees, MOIS_DEPENSES_PRECAUTION);
  return mois > 0 ? round2(total / mois) : 0;
}

export type CouverturePrecaution = { mois: number; objectifEuros: number; ecart: number };

// ecart = liquidités − objectif : négatif = ce qu'il manque pour l'atteindre.
export function couverturePrecaution(liquidites: number, depensesMensuelles: number, objectifMois: number): CouverturePrecaution | null {
  if (depensesMensuelles <= 0) return null;
  const objectifEuros = round2(objectifMois * depensesMensuelles);
  return { mois: round2(liquidites / depensesMensuelles), objectifEuros, ecart: round2(liquidites - objectifEuros) };
}

export function alertePrecaution(vue: string, mois: string, couverture: CouverturePrecaution | null, objectifMois: number): Alerte | null {
  if (!couverture || couverture.ecart >= 0) return null;
  return {
    cle: `precaution:${vue}:${mois}`,
    titre: "Épargne de précaution sous l'objectif",
    corps: `${couverture.mois.toLocaleString("fr-FR")} mois de dépenses couverts sur ${objectifMois} visés (${libelleVue(vue)}) : il manque ${formatEUR(-couverture.ecart)}.`,
    url: `/tableau-de-bord?vue=${vue}`,
  };
}
