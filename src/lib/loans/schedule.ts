import type { AmortizationType, InsuranceBase } from "@/generated/prisma/client";

export type ScheduleRow = {
  installmentNumber: number;
  dueDate: Date;
  principalPart: number;
  interestPart: number;
  insurancePart: number;
  totalPayment: number;
  remainingAfter: number;
};

export type LoanScheduleParams = {
  initialAmount: number;
  interestRate: number; // taux annuel en %, ex. 3.45
  insuranceRate: number; // taux annuel en % de la base d'assurance
  insuranceBase: InsuranceBase;
  durationMonths: number;
  firstPaymentDate: Date;
  amortizationType: AmortizationType;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

function monthlyRate(annualRatePercent: number): number {
  return annualRatePercent / 100 / 12;
}

function monthlyInsurance(params: LoanScheduleParams, base: number): number {
  return round2((base * params.insuranceRate) / 100 / 12);
}

function insuranceBaseAmount(params: LoanScheduleParams, remainingCapital: number): number {
  return params.insuranceBase === "CAPITAL_INITIAL" ? params.initialAmount : remainingCapital;
}

// §6.4.1 — amortissement constant (mensualité fixe), le cas standard du
// crédit immobilier français.
export function computeAmortissableSchedule(params: LoanScheduleParams): ScheduleRow[] {
  const i = monthlyRate(params.interestRate);
  const n = params.durationMonths;
  const C = params.initialAmount;
  const m = i === 0 ? C / n : (C * i) / (1 - Math.pow(1 + i, -n));

  const rows: ScheduleRow[] = [];
  let remaining = C;

  for (let k = 1; k <= n; k++) {
    const interestPart = round2(remaining * i);
    const insurancePart = monthlyInsurance(params, insuranceBaseAmount(params, remaining));
    // Dernière échéance : absorbe l'écart d'arrondi cumulé pour finir pile à 0.
    const principalPart = k === n ? remaining : round2(m - interestPart);
    const remainingAfter = k === n ? 0 : round2(remaining - principalPart);

    rows.push({
      installmentNumber: k,
      dueDate: addMonths(params.firstPaymentDate, k - 1),
      principalPart: round2(principalPart),
      interestPart,
      insurancePart,
      totalPayment: round2(principalPart + interestPart + insurancePart),
      remainingAfter,
    });

    remaining = remainingAfter;
  }

  return rows;
}

// §6.4.2 — in fine : seuls les intérêts sont payés, le capital tombe
// intégralement à la dernière échéance.
export function computeInFineSchedule(params: LoanScheduleParams): ScheduleRow[] {
  const i = monthlyRate(params.interestRate);
  const n = params.durationMonths;
  const C = params.initialAmount;

  const rows: ScheduleRow[] = [];
  for (let k = 1; k <= n; k++) {
    const interestPart = round2(C * i);
    const insurancePart = monthlyInsurance(params, insuranceBaseAmount(params, C));
    const principalPart = k === n ? C : 0;
    const remainingAfter = k === n ? 0 : C;

    rows.push({
      installmentNumber: k,
      dueDate: addMonths(params.firstPaymentDate, k - 1),
      principalPart,
      interestPart,
      insurancePart,
      totalPayment: round2(principalPart + interestPart + insurancePart),
      remainingAfter,
    });
  }
  return rows;
}

// §6.4.4 — dégressif : part de capital fixe (C/n), intérêts et mensualité
// décroissants. Rare pour les particuliers en France, plus fréquent en pro.
export function computeDegressifSchedule(params: LoanScheduleParams): ScheduleRow[] {
  const i = monthlyRate(params.interestRate);
  const n = params.durationMonths;
  const C = params.initialAmount;
  const principalConstant = round2(C / n);

  const rows: ScheduleRow[] = [];
  let remaining = C;

  for (let k = 1; k <= n; k++) {
    const interestPart = round2(remaining * i);
    const insurancePart = monthlyInsurance(params, insuranceBaseAmount(params, remaining));
    // Dernière échéance : absorbe l'écart d'arrondi cumulé.
    const principalPart = k === n ? remaining : principalConstant;
    const remainingAfter = k === n ? 0 : round2(remaining - principalPart);

    rows.push({
      installmentNumber: k,
      dueDate: addMonths(params.firstPaymentDate, k - 1),
      principalPart: round2(principalPart),
      interestPart,
      insurancePart,
      totalPayment: round2(principalPart + interestPart + insurancePart),
      remainingAfter,
    });

    remaining = remainingAfter;
  }

  return rows;
}

export const SUPPORTED_AMORTIZATION_TYPES: AmortizationType[] = [
  "AMORTISSABLE",
  "IN_FINE",
  "DEGRESSIF",
  "PALIERS",
];

export function generateSchedule(params: LoanScheduleParams): ScheduleRow[] {
  switch (params.amortizationType) {
    case "AMORTISSABLE":
      return computeAmortissableSchedule(params);
    case "IN_FINE":
      return computeInFineSchedule(params);
    case "DEGRESSIF":
      return computeDegressifSchedule(params);
    case "PALIERS":
      throw new Error("PALIERS nécessite generatePhasedSchedule (liste de phases), pas generateSchedule.");
    default:
      throw new Error(`Type d'amortissement non supporté : ${params.amortizationType}`);
  }
}

// ---------------------------------------------------------------------------
// Moteur par phases (L4b) — différés (§6.5) et paliers (§6.4.3).
//
// Une phase couvre un nombre de mois donné et consomme/produit le CRD de
// la phase précédente. Le passé n'est jamais recalculé : chaque phase part
// du CRD de fin de la phase précédente (capitalisé si différé total).
// ---------------------------------------------------------------------------

export type PhaseSpec =
  | { phaseType: "DIFFERE_TOTAL"; months: number }
  | { phaseType: "DIFFERE_PARTIEL"; months: number }
  | { phaseType: "AMORTISSEMENT"; months: number }
  | { phaseType: "PALIER"; months: number; paymentAmount: number };

export type PhasedLoanParams = {
  initialAmount: number;
  interestRate: number;
  insuranceRate: number;
  insuranceBase: InsuranceBase;
  firstPaymentDate: Date;
  phases: PhaseSpec[];
};

export function generatePhasedSchedule(params: PhasedLoanParams): ScheduleRow[] {
  const totalMonths = params.phases.reduce((acc, p) => acc + p.months, 0);
  const i = monthlyRate(params.interestRate);

  const rows: ScheduleRow[] = [];
  let remaining = params.initialAmount;
  let installmentNumber = 0;

  for (const phase of params.phases) {
    // Mensualité recalculée sur le CRD en entrée de phase — c'est ce qui
    // gère correctement le cas "amortissement après différé total" : le
    // CRD est déjà capitalisé à ce stade (piège §6.5).
    const amortMonthlyPayment =
      phase.phaseType === "AMORTISSEMENT"
        ? i === 0
          ? remaining / phase.months
          : (remaining * i) / (1 - Math.pow(1 + i, -phase.months))
        : undefined;

    for (let m = 1; m <= phase.months; m++) {
      installmentNumber++;
      const isLastOfLoan = installmentNumber === totalMonths;
      const insurancePart = round2(
        ((params.insuranceBase === "CAPITAL_INITIAL" ? params.initialAmount : remaining) *
          params.insuranceRate) /
          100 /
          12
      );

      let principalPart: number;
      let interestPart: number;
      let remainingAfter: number;
      let totalPayment: number;

      switch (phase.phaseType) {
        case "DIFFERE_TOTAL": {
          // Rien n'est remboursé : les intérêts non payés sont capitalisés,
          // le CRD augmente (§6.5, "différé total avec capitalisation").
          interestPart = round2(remaining * i);
          principalPart = 0;
          remainingAfter = round2(remaining * (1 + i));
          totalPayment = insurancePart; // seule l'assurance est réellement décaissée
          break;
        }
        case "DIFFERE_PARTIEL": {
          // Intérêts + assurance payés, capital inchangé (§6.5).
          interestPart = round2(remaining * i);
          principalPart = 0;
          remainingAfter = remaining;
          totalPayment = round2(interestPart + insurancePart);
          break;
        }
        case "PALIER": {
          interestPart = round2(remaining * i);
          principalPart = isLastOfLoan ? remaining : round2(phase.paymentAmount - interestPart);
          remainingAfter = isLastOfLoan ? 0 : round2(remaining - principalPart);
          totalPayment = round2(principalPart + interestPart + insurancePart);
          break;
        }
        case "AMORTISSEMENT":
        default: {
          interestPart = round2(remaining * i);
          principalPart = isLastOfLoan ? remaining : round2(amortMonthlyPayment! - interestPart);
          remainingAfter = isLastOfLoan ? 0 : round2(remaining - principalPart);
          totalPayment = round2(principalPart + interestPart + insurancePart);
          break;
        }
      }

      rows.push({
        installmentNumber,
        dueDate: addMonths(params.firstPaymentDate, installmentNumber - 1),
        principalPart: round2(principalPart),
        interestPart,
        insurancePart,
        totalPayment,
        remainingAfter,
      });

      remaining = remainingAfter;
    }
  }

  return rows;
}

// CRD à une date donnée, dérivé de l'échéancier plutôt que d'un champ
// caché à part — décision verrouillée pour la courbe de patrimoine net.
export function remainingCapitalAt(
  schedule: Pick<ScheduleRow, "dueDate" | "remainingAfter">[],
  initialAmount: number,
  date: Date
): number {
  const past = schedule
    .filter((row) => row.dueDate.getTime() <= date.getTime())
    .sort((a, b) => b.dueDate.getTime() - a.dueDate.getTime());
  return past.length > 0 ? past[0].remainingAfter : initialAmount;
}
