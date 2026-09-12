import { prisma } from "@/lib/db";
import {
  generateSchedule,
  generatePhasedSchedule,
  remainingCapitalAt,
  addMonths,
  type PhaseSpec,
} from "@/lib/loans/schedule";
import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
} from "@/generated/prisma/client";

export async function listLoansByOwner() {
  return prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      loans: { orderBy: { startDate: "desc" } },
    },
  });
}

export async function getLoanDetail(id: string) {
  return prisma.loan.findUnique({
    where: { id },
    include: {
      owner: true,
      schedules: { orderBy: { installmentNumber: "asc" } },
      phases: { orderBy: { sequence: "asc" } },
    },
  });
}

// CRD à aujourd'hui, dérivé de l'échéancier plutôt que du champ
// remainingCapital (qui n'est qu'un cache mis à jour à la création/aux
// événements L4c) — décision verrouillée pour la courbe de patrimoine net.
export function currentRemainingCapital(
  loan: { initialAmount: unknown; schedules: { dueDate: Date; remainingAfter: unknown }[] },
  at: Date = new Date()
): number {
  return remainingCapitalAt(
    loan.schedules.map((s) => ({ dueDate: s.dueDate, remainingAfter: Number(s.remainingAfter) })),
    Number(loan.initialAmount),
    at
  );
}

// Différé initial optionnel (§6.5), applicable à un prêt AMORTISSABLE :
// une phase de différé suivie d'une phase d'amortissement sur la durée
// restante.
export type DeferralInput = {
  phaseType: "DIFFERE_TOTAL" | "DIFFERE_PARTIEL";
  months: number;
};

// Paliers (§6.4.3) : mensualités successives (hors assurance) sur des
// tranches de durée données, dont la somme doit couvrir durationMonths.
export type PalierInput = { months: number; paymentAmount: number };

export type CreateLoanInput = {
  ownerId: string;
  label: string;
  loanType: LoanType;
  amortizationType: AmortizationType;
  rateType: RateType;
  initialAmount: number;
  interestRate: number;
  insuranceRate: number;
  insuranceBase: InsuranceBase;
  startDate: Date;
  firstPaymentDate: Date;
  durationMonths: number;
  deferral?: DeferralInput;
  palierPhases?: PalierInput[];
};

function buildPhaseSpecs(input: CreateLoanInput): PhaseSpec[] | null {
  if (input.amortizationType === "PALIERS") {
    const palierPhases = input.palierPhases ?? [];
    if (palierPhases.length === 0) {
      throw new Error("Au moins une phase palier est requise pour un prêt PALIERS.");
    }
    const totalMonths = palierPhases.reduce((acc, p) => acc + p.months, 0);
    if (totalMonths !== input.durationMonths) {
      throw new Error(
        `La somme des durées des paliers (${totalMonths} mois) doit être égale à la durée totale du prêt (${input.durationMonths} mois).`
      );
    }
    return palierPhases.map((p) => ({
      phaseType: "PALIER" as const,
      months: p.months,
      paymentAmount: p.paymentAmount,
    }));
  }

  if (input.amortizationType === "AMORTISSABLE" && input.deferral) {
    if (input.deferral.months >= input.durationMonths) {
      throw new Error("La durée du différé doit être strictement inférieure à la durée totale du prêt.");
    }
    return [
      { phaseType: input.deferral.phaseType, months: input.deferral.months },
      { phaseType: "AMORTISSEMENT", months: input.durationMonths - input.deferral.months },
    ];
  }

  return null; // pas de phases : moteur L4a phase-less (AMORTISSABLE simple, IN_FINE, DEGRESSIF)
}

export async function createLoan(input: CreateLoanInput) {
  const phaseSpecs = buildPhaseSpecs(input);

  const schedule = phaseSpecs
    ? generatePhasedSchedule({
        initialAmount: input.initialAmount,
        interestRate: input.interestRate,
        insuranceRate: input.insuranceRate,
        insuranceBase: input.insuranceBase,
        firstPaymentDate: input.firstPaymentDate,
        phases: phaseSpecs,
      })
    : generateSchedule({
        initialAmount: input.initialAmount,
        interestRate: input.interestRate,
        insuranceRate: input.insuranceRate,
        insuranceBase: input.insuranceBase,
        durationMonths: input.durationMonths,
        firstPaymentDate: input.firstPaymentDate,
        amortizationType: input.amortizationType,
      });

  const firstRow = schedule[0];
  const lastRow = schedule[schedule.length - 1];
  const monthlyPayment = firstRow.principalPart + firstRow.interestPart;

  return prisma.$transaction(async (tx) => {
    const loan = await tx.loan.create({
      data: {
        ownerId: input.ownerId,
        label: input.label,
        loanType: input.loanType,
        amortizationType: input.amortizationType,
        rateType: input.rateType,
        initialAmount: input.initialAmount,
        remainingCapital: input.initialAmount,
        interestRate: input.interestRate,
        insuranceRate: input.insuranceRate,
        insuranceBase: input.insuranceBase,
        startDate: input.startDate,
        firstPaymentDate: input.firstPaymentDate,
        endDate: lastRow.dueDate,
        durationMonths: input.durationMonths,
        monthlyPayment,
      },
    });

    await tx.loanSchedule.createMany({
      data: schedule.map((row) => ({
        loanId: loan.id,
        installmentNumber: row.installmentNumber,
        dueDate: row.dueDate,
        status: "PREVU",
        principalPart: row.principalPart,
        interestPart: row.interestPart,
        insurancePart: row.insurancePart,
        totalPayment: row.totalPayment,
        remainingAfter: row.remainingAfter,
      })),
    });

    if (phaseSpecs) {
      let cursor = input.firstPaymentDate;
      let sequence = 1;
      for (const phase of phaseSpecs) {
        const phaseStart = cursor;
        const phaseEnd = addMonths(cursor, phase.months - 1);
        await tx.loanPhase.create({
          data: {
            loanId: loan.id,
            sequence: sequence++,
            phaseType: phase.phaseType,
            startDate: phaseStart,
            endDate: phaseEnd,
            paymentAmount: phase.phaseType === "PALIER" ? phase.paymentAmount : null,
            capitalizeInterest: phase.phaseType === "DIFFERE_TOTAL",
          },
        });
        cursor = addMonths(cursor, phase.months);
      }
    }

    return loan;
  });
}

export async function deleteLoan(id: string) {
  await prisma.loan.delete({ where: { id } });
}
