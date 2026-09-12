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

function addMonths(date: Date, months: number): Date {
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

// Types supportés par le moteur en l'état (L4a). PALIERS nécessite les
// LOAN_PHASE du lot L4b.
export const SUPPORTED_AMORTIZATION_TYPES: AmortizationType[] = [
  "AMORTISSABLE",
  "IN_FINE",
  "DEGRESSIF",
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
      throw new Error("Amortissement par paliers pas encore implémenté (lot L4b).");
    default:
      throw new Error(`Type d'amortissement non supporté : ${params.amortizationType}`);
  }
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
