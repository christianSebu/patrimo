import type { InsuranceBase } from "@/generated/prisma/client";
import {
  generatePhasedSchedule,
  requiredMonthsForFixedPayment,
  type PhaseSpec,
  type ScheduleRow,
} from "./schedule";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function monthsBetweenInclusive(start: Date, end: Date): number {
  const months =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  return months + 1;
}

export type LoanContext = {
  initialAmount: number; // capital initial du prêt entier (base assurance CAPITAL_INITIAL)
  interestRate: number; // taux de base actuel du prêt
  insuranceRate: number;
  insuranceBase: InsuranceBase;
};

// État de l'échéancier juste avant la date d'effet de l'événement — dérivé
// de la dernière échéance conservée (le "passé figé", cf. décision verrouillée).
export type ScheduleContext = {
  remainingBefore: number;
  currentMonthlyPayment: number;
  originalRemainingCount: number; // nb d'échéances qui existaient de effectiveDate à l'ancienne fin
  effectiveDate: Date;
};

export type EventInput =
  | {
      eventType: "PAUSE";
      endDate: Date;
      pauseMode: "REPORT_TOTAL" | "REPORT_PARTIEL";
      pauseImpact: "ALLONGE_DUREE" | "AUGMENTE_ECHEANCES";
    }
  | { eventType: "MODULATION"; newPaymentAmount: number }
  // Réutilise les mêmes deux modes que la pause : ALLONGE_DUREE = mensualité
  // conservée (durée réduite), AUGMENTE_ECHEANCES = durée conservée
  // (mensualité réduite) — même mécanique mathématique, cf. §6.9.
  | { eventType: "REMB_ANTICIPE"; amount: number; impact: "ALLONGE_DUREE" | "AUGMENTE_ECHEANCES" }
  | { eventType: "REVISION_TAUX"; newRate: number }
  | { eventType: "RECALAGE"; realRemainingCapital: number };

export type RegenerationResult = {
  rows: ScheduleRow[]; // renumérotées à partir de 1 ; le caller décale avec le nb d'échéances déjà figées
  phases: PhaseSpec[]; // pour persistance LoanPhase
  newMonthlyPayment: number;
  startCapital: number; // CRD juste après l'événement — pour rafraîchir Loan.remainingCapital
  note?: string;
};

export function computeEventRegeneration(
  loan: LoanContext,
  ctx: ScheduleContext,
  input: EventInput
): RegenerationResult {
  const common = {
    interestRate: loan.interestRate,
    insuranceRate: loan.insuranceRate,
    insuranceBase: loan.insuranceBase,
    insuranceInitialCapital: loan.initialAmount,
    firstPaymentDate: ctx.effectiveDate,
  };

  switch (input.eventType) {
    case "PAUSE": {
      const pauseMonths = monthsBetweenInclusive(ctx.effectiveDate, input.endDate);
      if (pauseMonths >= ctx.originalRemainingCount) {
        throw new Error("La pause dépasse (ou égale) la durée restante du prêt.");
      }
      const pausePhase: PhaseSpec = {
        phaseType: input.pauseMode === "REPORT_TOTAL" ? "DIFFERE_TOTAL" : "DIFFERE_PARTIEL",
        months: pauseMonths,
      };

      // CRD à la sortie de la pause, nécessaire pour dimensionner la phase
      // de reprise (ALLONGE_DUREE a besoin du n, AUGMENTE_ECHEANCES du CRD).
      const pauseOnly = generatePhasedSchedule({ ...common, initialAmount: ctx.remainingBefore, phases: [pausePhase] });
      const crdAfterPause = pauseOnly[pauseOnly.length - 1].remainingAfter;
      const remainingMonthsAfterPause = ctx.originalRemainingCount - pauseMonths;

      const resumptionPhase: PhaseSpec =
        input.pauseImpact === "ALLONGE_DUREE"
          ? {
              phaseType: "PALIER",
              months: requiredMonthsForFixedPayment(crdAfterPause, loan.interestRate, ctx.currentMonthlyPayment),
              paymentAmount: ctx.currentMonthlyPayment,
            }
          : { phaseType: "AMORTISSEMENT", months: remainingMonthsAfterPause };

      const phases = [pausePhase, resumptionPhase];
      const rows = generatePhasedSchedule({ ...common, initialAmount: ctx.remainingBefore, phases });
      const resumptionFirstRow = rows[pauseMonths];
      return {
        rows,
        phases,
        newMonthlyPayment: resumptionFirstRow.principalPart + resumptionFirstRow.interestPart,
        startCapital: ctx.remainingBefore,
      };
    }

    case "MODULATION": {
      const n = requiredMonthsForFixedPayment(ctx.remainingBefore, loan.interestRate, input.newPaymentAmount);
      const phases: PhaseSpec[] = [{ phaseType: "PALIER", months: n, paymentAmount: input.newPaymentAmount }];
      const rows = generatePhasedSchedule({ ...common, initialAmount: ctx.remainingBefore, phases });
      return { rows, phases, newMonthlyPayment: input.newPaymentAmount, startCapital: ctx.remainingBefore };
    }

    case "REMB_ANTICIPE": {
      const newRemaining = round2(ctx.remainingBefore - input.amount);
      if (newRemaining <= 0) {
        // Solde intégral du prêt à la date d'effet.
        const i = loan.interestRate / 100 / 12;
        const interestPart = round2(ctx.remainingBefore * i);
        const row: ScheduleRow = {
          installmentNumber: 1,
          dueDate: ctx.effectiveDate,
          principalPart: ctx.remainingBefore,
          interestPart,
          insurancePart: 0,
          totalPayment: round2(ctx.remainingBefore + interestPart),
          remainingAfter: 0,
        };
        return { rows: [row], phases: [], newMonthlyPayment: 0, startCapital: 0, note: "Prêt soldé intégralement." };
      }

      const phases: PhaseSpec[] =
        input.impact === "ALLONGE_DUREE"
          ? [
              {
                phaseType: "PALIER",
                months: requiredMonthsForFixedPayment(newRemaining, loan.interestRate, ctx.currentMonthlyPayment),
                paymentAmount: ctx.currentMonthlyPayment,
              },
            ]
          : [{ phaseType: "AMORTISSEMENT", months: ctx.originalRemainingCount }];

      const rows = generatePhasedSchedule({ ...common, initialAmount: newRemaining, phases });
      return {
        rows,
        phases,
        newMonthlyPayment: rows[0].principalPart + rows[0].interestPart,
        startCapital: newRemaining,
      };
    }

    case "REVISION_TAUX": {
      const phases: PhaseSpec[] = [
        { phaseType: "AMORTISSEMENT", months: ctx.originalRemainingCount, rate: input.newRate },
      ];
      const rows = generatePhasedSchedule({ ...common, initialAmount: ctx.remainingBefore, phases });
      return {
        rows,
        phases,
        newMonthlyPayment: rows[0].principalPart + rows[0].interestPart,
        startCapital: ctx.remainingBefore,
      };
    }

    case "RECALAGE": {
      const ecart = round2(input.realRemainingCapital - ctx.remainingBefore);
      const ecartPct = ctx.remainingBefore !== 0 ? (ecart / ctx.remainingBefore) * 100 : 0;
      const note =
        Math.abs(ecartPct) > 0.5
          ? `Écart constaté : ${ecart.toFixed(2)}€ (${ecartPct.toFixed(2)}%) — au-delà de 0.5%, signe possible d'un paramètre mal saisi.`
          : `Écart constaté : ${ecart.toFixed(2)}€ (${ecartPct.toFixed(2)}%).`;

      const phases: PhaseSpec[] = [{ phaseType: "AMORTISSEMENT", months: ctx.originalRemainingCount }];
      const rows = generatePhasedSchedule({
        ...common,
        initialAmount: input.realRemainingCapital,
        phases,
      });
      return {
        rows,
        phases,
        newMonthlyPayment: rows[0].principalPart + rows[0].interestPart,
        startCapital: input.realRemainingCapital,
        note,
      };
    }

    default:
      throw new Error(`Type d'événement non supporté : ${(input as EventInput).eventType}`);
  }
}
