import { AccountType, FiscalEnvelope, AssetBucket, OwnerType } from "@/generated/prisma/client";

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  COMPTE_COURANT: "Compte courant",
  LIVRET_A: "Livret A",
  LDDS: "LDDS",
  LEP: "LEP",
  CEL: "CEL",
  PEL: "PEL",
  LIVRET_BANCAIRE: "Livret bancaire",
  PEA: "PEA",
  PEA_PME: "PEA-PME",
  CTO: "Compte-titres (CTO)",
  ASSURANCE_VIE: "Assurance-vie",
  PER_INDIVIDUEL: "PER individuel",
  PER_ENTREPRISE: "PER entreprise",
  COMPTE_COURANT_SOCIETE: "Compte courant société",
  COMPTE_COURANT_ASSOCIE: "Compte courant d'associé",
  CRYPTO: "Wallet crypto",
};

export const FISCAL_ENVELOPE_LABELS: Record<FiscalEnvelope, string> = {
  AUCUNE: "Aucune",
  EPARGNE_REGLEMENTEE: "Épargne réglementée",
  PEA: "PEA",
  ASSURANCE_VIE: "Assurance-vie",
  PER: "PER",
  PROFESSIONNELLE: "Professionnelle",
};

// Suggestion par défaut d'enveloppe fiscale selon le type de compte — l'utilisateur
// garde la main pour corriger (voir formulaire de création).
export function suggestFiscalEnvelope(accountType: AccountType): FiscalEnvelope {
  switch (accountType) {
    case "LIVRET_A":
    case "LDDS":
    case "LEP":
    case "CEL":
    case "PEL":
      return "EPARGNE_REGLEMENTEE";
    case "PEA":
    case "PEA_PME":
      return "PEA";
    case "ASSURANCE_VIE":
      return "ASSURANCE_VIE";
    case "PER_INDIVIDUEL":
    case "PER_ENTREPRISE":
      return "PER";
    case "COMPTE_COURANT_SOCIETE":
    case "COMPTE_COURANT_ASSOCIE":
      return "PROFESSIONNELLE";
    default:
      return "AUCUNE";
  }
}

// §7.2 — vue "liquide vs immobilisé". PEA/CTO sont classés liquides (pas de
// blocage légal, juste un risque de marché) ; seuls AV/PER sont immobilisés
// (PER légalement bloqué jusqu'à la retraite hors exceptions ; AV traitée
// ici comme long terme malgré l'absence de blocage légal strict).
export function isLiquidAccountType(accountType: AccountType): boolean {
  return accountType !== "ASSURANCE_VIE" && accountType !== "PER_INDIVIDUEL" && accountType !== "PER_ENTREPRISE";
}

// Budget (issue #24) : seul le compte courant d'un détenteur personnel sert
// la vie de tous les jours par défaut — ni les comptes de l'EURL/SCI (leur CA
// et leurs charges fausseraient le budget perso), ni les livrets, ni
// l'investissement. Modifiable ensuite sur la fiche du compte.
export function inclusDansBudgetParDefaut(accountType: AccountType, ownerType: OwnerType): boolean {
  return accountType === "COMPTE_COURANT" && ownerType === "PERSONNEL";
}

// Matelas de sécurité (issue #29) : épargne de précaution disponible tout de
// suite et sans risque de perte — comptes courants et livrets, comme Finary.
// Pas le PEA, la crypto ni le PEL, que isLiquidAccountType compte comme liquides.
const TYPES_EPARGNE_PRECAUTION = new Set<AccountType>(["COMPTE_COURANT", "LIVRET_A", "LDDS", "LEP", "LIVRET_BANCAIRE"]);
export function estEpargneDePrecaution(accountType: AccountType): boolean {
  return TYPES_EPARGNE_PRECAUTION.has(accountType);
}

// Nom de l'AssetClass seedée (voir prisma/seed.ts) à utiliser par défaut
// pour le HOLDING unique d'un compte manuel — l'utilisateur n'a pas encore
// de détail de composition (réservé à l'import de relevés, V2 §9). Ce sont
// des hypothèses de répartition par défaut, pas une donnée réelle observée.
export function defaultAssetClassNameFor(accountType: AccountType): string {
  switch (accountType) {
    case "COMPTE_COURANT":
    case "LIVRET_A":
    case "LDDS":
    case "LEP":
    case "CEL":
    case "PEL":
    case "LIVRET_BANCAIRE":
    case "COMPTE_COURANT_SOCIETE":
    case "COMPTE_COURANT_ASSOCIE":
      return "Liquidités";
    case "PEA":
    case "PEA_PME":
    case "CTO":
    case "PER_INDIVIDUEL":
    case "PER_ENTREPRISE":
    case "ASSURANCE_VIE":
      return "Actions";
    case "CRYPTO":
      return "Crypto";
    default:
      return "Autre";
  }
}

// Classe (bucket) des AssetClass seedées par défaut, sans requête : sert à
// classer un compte qui n'a aucune ligne exploitable.
const BUCKET_PAR_NOM: Record<string, AssetBucket> = { Liquidités: "LIQUIDITES", Actions: "ACTIONS", Crypto: "CRYPTO", Autre: "AUTRE" };
export function bucketParDefaut(accountType: AccountType): AssetBucket {
  return BUCKET_PAR_NOM[defaultAssetClassNameFor(accountType)] ?? "AUTRE";
}

// Répartition d'un compte par classe d'actifs (camembert du tableau de bord) :
// sa valeur — celle du patrimoine brut — au prorata de ses lignes. Les lignes
// seules ne suffisent pas : celle d'un compte courant n'est pas mise à jour par
// la synchro bancaire, et un compte créé par connexion n'en a aucune. Sans
// ligne exploitable (aucune, ou total ≤ 0), tout va dans la classe par défaut.
export function repartirParClasse(
  valeur: number,
  lignes: { bucket: AssetBucket; valeur: number }[],
  parDefaut: AssetBucket
): Map<AssetBucket, number> {
  const total = lignes.reduce((s, l) => s + l.valeur, 0);
  const repartition = new Map<AssetBucket, number>();
  if (total <= 0) return repartition.set(parDefaut, valeur);
  for (const l of lignes) repartition.set(l.bucket, (repartition.get(l.bucket) ?? 0) + (valeur * l.valeur) / total);
  return repartition;
}

export const ASSET_BUCKET_LABELS: Record<AssetBucket, string> = {
  LIQUIDITES: "Liquidités",
  ACTIONS: "Actions",
  OBLIGATIONS: "Obligations",
  IMMOBILIER: "Immobilier (physique + SCPI/OPCI)",
  FONDS_EURO: "Fonds euro",
  CRYPTO: "Crypto-actifs",
  AUTRE: "Autre",
};

// Regroupement grand public pour la page "Actifs" (§ ticket refonte visuelle)
// — plus large que AssetBucket (qui sert au donut de répartition par
// composition de holding) : ici on classe par type de compte/bien, pas par
// composition réelle.
export const ASSET_CATEGORIES = [
  "COMPTES_BANCAIRES",
  "IMMOBILIER",
  "CRYPTOMONNAIES",
  "INVESTISSEMENTS",
  "AUTRES",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  COMPTES_BANCAIRES: "Comptes bancaires",
  IMMOBILIER: "Immobilier",
  CRYPTOMONNAIES: "Cryptomonnaies",
  INVESTISSEMENTS: "Investissements",
  AUTRES: "Autres actifs",
};

export function categoryForAccountType(accountType: AccountType): AssetCategory {
  switch (accountType) {
    case "CRYPTO":
      return "CRYPTOMONNAIES";
    case "PEA":
    case "PEA_PME":
    case "CTO":
    case "ASSURANCE_VIE":
    case "PER_INDIVIDUEL":
    case "PER_ENTREPRISE":
      return "INVESTISSEMENTS";
    case "COMPTE_COURANT":
    case "LIVRET_A":
    case "LDDS":
    case "LEP":
    case "CEL":
    case "PEL":
    case "LIVRET_BANCAIRE":
    case "COMPTE_COURANT_SOCIETE":
    case "COMPTE_COURANT_ASSOCIE":
      return "COMPTES_BANCAIRES";
    default:
      return "AUTRES";
  }
}
