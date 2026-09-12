import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
  PhaseType,
} from "@/generated/prisma/client";

export const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  IMMOBILIER: "Immobilier",
  CONSO: "Consommation",
  PRO: "Professionnel",
  DECOUVERT: "Découvert",
  RELAIS: "Prêt relais",
};

export const AMORTIZATION_TYPE_LABELS: Record<AmortizationType, string> = {
  AMORTISSABLE: "Amortissable (mensualité fixe)",
  IN_FINE: "In fine",
  PALIERS: "Paliers",
  DEGRESSIF: "Dégressif (capital constant)",
};

export const RATE_TYPE_LABELS: Record<RateType, string> = {
  FIXE: "Fixe",
  VARIABLE: "Variable",
  REVISABLE_CAPE: "Révisable (capé)",
};

export const INSURANCE_BASE_LABELS: Record<InsuranceBase, string> = {
  CAPITAL_INITIAL: "Capital initial",
  CAPITAL_RESTANT_DU: "Capital restant dû",
};

export const PHASE_TYPE_LABELS: Record<PhaseType, string> = {
  DIFFERE_TOTAL: "Différé total",
  DIFFERE_PARTIEL: "Différé partiel",
  AMORTISSEMENT: "Amortissement",
  PALIER: "Palier",
};
