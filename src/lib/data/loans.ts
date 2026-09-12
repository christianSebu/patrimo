import { prisma } from "@/lib/db";
import { generateSchedule, remainingCapitalAt } from "@/lib/loans/schedule";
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
};

export async function createLoan(input: CreateLoanInput) {
  const schedule = generateSchedule({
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

    return loan;
  });
}

export async function deleteLoan(id: string) {
  await prisma.loan.delete({ where: { id } });
}
