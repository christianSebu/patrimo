import { computeAmortissableSchedule, computeInFineSchedule, type ScheduleRow } from "./schedule";
import { computeEventRegeneration, type LoanContext, type ScheduleContext, type EventInput } from "./events";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type SimulationResult = {
  currentRemainingCount: number;
  currentTotalRemainingCost: number; // intérêts + assurance restant à payer si rien ne change
  currentEndDate: Date;
  simulatedRemainingCount: number;
  simulatedTotalCost: number;
  simulatedEndDate: Date;
  interestSaved: number; // peut être négatif (ex. pause en report total)
  newMonthlyPayment: number;
  // §6.9 — IRA plafonnée légalement au plus faible de 3% du capital remboursé
  // ou 6 mois d'intérêts sur ce capital. Valeur indicative (plafond légal),
  // le montant réellement facturé dépend du contrat.
  earlyRepaymentPenalty?: number;
  note?: string;
};

function totalCost(rows: ScheduleRow[]): number {
  return round2(rows.reduce((acc, r) => acc + r.interestPart + r.insurancePart, 0));
}

export function simulateEvent(
  loan: LoanContext,
  ctx: ScheduleContext,
  currentRemainingRows: ScheduleRow[],
  input: EventInput
): SimulationResult {
  const result = computeEventRegeneration(loan, ctx, input);

  const currentTotalRemainingCost = totalCost(currentRemainingRows);
  const simulatedTotalCost = totalCost(result.rows);

  let earlyRepaymentPenalty: number | undefined;
  if (input.eventType === "REMB_ANTICIPE") {
    const base = Math.min(input.amount, ctx.remainingBefore);
    const i = loan.interestRate / 100 / 12;
    const sixMonthsInterest = base * i * 6;
    const threePercentCapital = 0.03 * base;
    earlyRepaymentPenalty = round2(Math.min(sixMonthsInterest, threePercentCapital));
  }

  return {
    currentRemainingCount: currentRemainingRows.length,
    currentTotalRemainingCost,
    currentEndDate: currentRemainingRows[currentRemainingRows.length - 1]?.dueDate ?? ctx.effectiveDate,
    simulatedRemainingCount: result.rows.length,
    simulatedTotalCost,
    simulatedEndDate: result.rows[result.rows.length - 1].dueDate,
    interestSaved: round2(currentTotalRemainingCost - simulatedTotalCost),
    newMonthlyPayment: result.newMonthlyPayment,
    earlyRepaymentPenalty,
    note: result.note,
  };
}

// §6.9 — comparateur générique amortissable vs in fine, indépendant de
// tout prêt existant (utile pour un arbitrage avant souscription, ex. SCI).
export type ComparisonInput = {
  initialAmount: number;
  interestRate: number;
  insuranceRate: number;
  durationMonths: number;
  firstPaymentDate: Date;
};

export type ComparisonResult = {
  amortissable: { monthlyPayment: number; totalInterest: number; totalInsurance: number; totalCost: number };
  inFine: { monthlyPayment: number; totalInterest: number; totalInsurance: number; totalCost: number };
};

export function compareAmortissableVsInFine(input: ComparisonInput): ComparisonResult {
  const amortRows = computeAmortissableSchedule({
    initialAmount: input.initialAmount,
    interestRate: input.interestRate,
    insuranceRate: input.insuranceRate,
    insuranceBase: "CAPITAL_INITIAL",
    durationMonths: input.durationMonths,
    firstPaymentDate: input.firstPaymentDate,
    amortizationType: "AMORTISSABLE",
  });
  const inFineRows = computeInFineSchedule({
    initialAmount: input.initialAmount,
    interestRate: input.interestRate,
    insuranceRate: input.insuranceRate,
    insuranceBase: "CAPITAL_INITIAL",
    durationMonths: input.durationMonths,
    firstPaymentDate: input.firstPaymentDate,
    amortizationType: "IN_FINE",
  });

  const summarize = (rows: ScheduleRow[]) => ({
    monthlyPayment: round2(rows[0].principalPart + rows[0].interestPart),
    totalInterest: round2(rows.reduce((a, r) => a + r.interestPart, 0)),
    totalInsurance: round2(rows.reduce((a, r) => a + r.insurancePart, 0)),
    totalCost: round2(rows.reduce((a, r) => a + r.interestPart + r.insurancePart, 0)),
  });

  return { amortissable: summarize(amortRows), inFine: summarize(inFineRows) };
}
