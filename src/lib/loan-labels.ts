import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
  PhaseType,
  LoanEventType,
  PauseMode,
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

export const LOAN_EVENT_TYPE_LABELS: Record<LoanEventType, string> = {
  PAUSE: "Pause",
  MODULATION: "Modulation",
  REMB_ANTICIPE: "Remboursement anticipé",
  REVISION_TAUX: "Révision de taux",
  RECALAGE: "Recalage",
};

export const PAUSE_MODE_LABELS: Record<PauseMode, string> = {
  REPORT_TOTAL: "Report total (rien payé, intérêts capitalisés)",
  REPORT_PARTIEL: "Report partiel (intérêts + assurance payés)",
};
