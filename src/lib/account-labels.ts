import { AccountType, FiscalEnvelope } from "@/generated/prisma/client";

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
