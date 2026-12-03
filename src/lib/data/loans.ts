import { prisma } from "@/lib/db";
import {
  generateSchedule,
  generatePhasedSchedule,
  remainingCapitalAt,
  addMonths,
  type PhaseSpec,
} from "@/lib/loans/schedule";
import {
  computeEventRegeneration,
  type EventInput,
  type LoanContext,
  type ScheduleContext,
} from "@/lib/loans/events";
import { simulateEvent, type SimulationResult } from "@/lib/loans/simulation";
import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
  PauseMode,
  PauseImpact,
} from "@/generated/prisma/client";

export async function listLoansByOwner() {
  return prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      loans: { orderBy: { startDate: "desc" }, include: { property: true, otherAsset: true } },
    },
  });
}

export async function getLoanDetail(id: string) {
  return prisma.loan.findUnique({
    where: { id },
    include: {
      owner: true,
      property: true,
      otherAsset: true,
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
  propertyId?: string | null;
  otherAssetId?: string | null;
};

// Valeur du champ « Actif financé » : "bien:<id>", "autre:<id>" ou "" —
// un crédit finance un seul actif, bien immobilier ou autre actif.
export function lireActifFinance(valeur: string): { propertyId: string | null; otherAssetId: string | null } {
  const [type, id] = valeur.split(":", 2);
  return {
    propertyId: type === "bien" && id ? id : null,
    otherAssetId: type === "autre" && id ? id : null,
  };
}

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

function computeLoanSchedule(input: CreateLoanInput) {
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
  return { phaseSpecs, schedule };
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function persistLoanSchedule(
  tx: TxClient,
  loanId: string,
  schedule: ReturnType<typeof generateSchedule>,
  phaseSpecs: PhaseSpec[] | null,
  firstPaymentDate: Date
) {
  await tx.loanSchedule.createMany({
    data: schedule.map((row) => ({
      loanId,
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
    // Décalage cumulé depuis la 1re échéance, pas de proche en proche : un
    // passage par février ramènerait sinon toutes les phases suivantes au 28.
    let offset = 0;
    let sequence = 1;
    for (const phase of phaseSpecs) {
      const phaseStart = addMonths(firstPaymentDate, offset);
      const phaseEnd = addMonths(firstPaymentDate, offset + phase.months - 1);
      await tx.loanPhase.create({
        data: {
          loanId,
          sequence: sequence++,
          phaseType: phase.phaseType,
          startDate: phaseStart,
          endDate: phaseEnd,
          paymentAmount: phase.phaseType === "PALIER" ? phase.paymentAmount : null,
          capitalizeInterest: phase.phaseType === "DIFFERE_TOTAL",
        },
      });
      offset += phase.months;
    }
  }
}

export async function createLoan(input: CreateLoanInput) {
  const { phaseSpecs, schedule } = computeLoanSchedule(input);
  const lastRow = schedule[schedule.length - 1];
  const monthlyPayment = schedule[0].principalPart + schedule[0].interestPart;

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
        propertyId: input.propertyId ?? null,
        otherAssetId: input.otherAssetId ?? null,
      },
    });

    await persistLoanSchedule(tx, loan.id, schedule, phaseSpecs, input.firstPaymentDate);

    return loan;
  });
}

// Édition complète des paramètres financiers d'un prêt (capital, taux,
// durée, dates, assurance, type d'amortissement, phases) : régénère tout
// l'échéancier depuis zéro. Autorisé uniquement tant qu'aucun LOAN_EVENT
// n'a été appliqué — au-delà, la régénération par événement (recalage,
// révision de taux...) est le bon outil, pas une réécriture complète qui
// invaliderait les événements déjà enregistrés.
export async function updateLoanParameters(loanId: string, input: CreateLoanInput) {
  const eventCount = await prisma.loanEvent.count({ where: { loanId } });
  if (eventCount > 0) {
    throw new Error(
      "Ce prêt a déjà des événements enregistrés (pause, modulation...) — utilise un événement pour le corriger plutôt qu'une édition complète, sous peine d'invalider l'historique."
    );
  }
  const paidCount = await prisma.loanSchedule.count({ where: { loanId, status: "PAYE" } });
  if (paidCount > 0) {
    throw new Error("Impossible de modifier les paramètres : des échéances sont déjà marquées payées.");
  }

  const { phaseSpecs, schedule } = computeLoanSchedule(input);
  const lastRow = schedule[schedule.length - 1];
  const monthlyPayment = schedule[0].principalPart + schedule[0].interestPart;

  return prisma.$transaction(async (tx) => {
    await tx.loanSchedule.deleteMany({ where: { loanId } });
    await tx.loanPhase.deleteMany({ where: { loanId } });
    await persistLoanSchedule(tx, loanId, schedule, phaseSpecs, input.firstPaymentDate);

    return tx.loan.update({
      where: { id: loanId },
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
        propertyId: input.propertyId ?? null,
        otherAssetId: input.otherAssetId ?? null,
        lastUpdatedAt: new Date(),
      },
    });
  });
}

// Édition des seuls champs descriptifs — toujours autorisée, aucun impact
// sur l'échéancier. Utilisée quand des événements existent déjà et que
// l'édition complète des paramètres financiers est verrouillée.
export type UpdateLoanMetadataInput = {
  ownerId: string;
  label: string;
  loanType: LoanType;
  rateType: RateType;
  propertyId?: string | null;
  otherAssetId?: string | null;
};

export async function updateLoanMetadata(loanId: string, input: UpdateLoanMetadataInput) {
  return prisma.loan.update({ where: { id: loanId }, data: input });
}

export async function deleteLoan(id: string) {
  await prisma.loan.delete({ where: { id } });
}

// ---------------------------------------------------------------------------
// Événements du cycle de vie (L4c) — §6.6-6.8. Chaque événement régénère
// uniquement la partie de l'échéancier postérieure à sa date d'effet ; le
// passé (échéances antérieures, y compris tout ce qui serait un jour marqué
// PAYE) reste figé. Note : le champ `pauseImpact` de LOAN_EVENT est réutilisé
// pour REMB_ANTICIPE (même mécanique mathématique : ALLONGE_DUREE = garder
// la mensualité et recalculer la durée, AUGMENTE_ECHEANCES = l'inverse).
// ---------------------------------------------------------------------------

export type ApplyLoanEventInput =
  | { eventType: "PAUSE"; effectiveDate: Date; endDate: Date; pauseMode: PauseMode; pauseImpact: PauseImpact; note?: string }
  | { eventType: "MODULATION"; effectiveDate: Date; newPaymentAmount: number; note?: string }
  | {
      eventType: "REMB_ANTICIPE";
      effectiveDate: Date;
      amount: number;
      impact: "ALLONGE_DUREE" | "AUGMENTE_ECHEANCES";
      note?: string;
    }
  | { eventType: "REVISION_TAUX"; effectiveDate: Date; newRate: number; note?: string }
  | { eventType: "RECALAGE"; effectiveDate: Date; realRemainingCapital: number; note?: string };

export async function listLoanEvents(loanId: string) {
  return prisma.loanEvent.findMany({ where: { loanId }, orderBy: { effectiveDate: "desc" } });
}

async function resolveEventContext(loanId: string, input: ApplyLoanEventInput) {
  const loan = await prisma.loan.findUnique({
    where: { id: loanId },
    include: {
      schedules: { orderBy: { installmentNumber: "asc" } },
      phases: true,
    },
  });
  if (!loan) throw new Error("Prêt introuvable.");

  const schedules = loan.schedules;
  const cutoffIndex = schedules.findIndex((s) => s.dueDate.getTime() >= input.effectiveDate.getTime());
  if (cutoffIndex === -1) {
    throw new Error("La date d'effet est postérieure à la fin du prêt.");
  }
  if (schedules.slice(cutoffIndex).some((s) => s.status === "PAYE")) {
    throw new Error("Impossible de régénérer : des échéances déjà payées se trouvent dans la période concernée.");
  }

  // Aligne la date d'effet sur une vraie échéance de l'échéancier existant.
  const effectiveDate = schedules[cutoffIndex].dueDate;
  const remainingBefore =
    cutoffIndex > 0 ? Number(schedules[cutoffIndex - 1].remainingAfter) : Number(loan.initialAmount);
  const currentMonthlyPayment =
    cutoffIndex > 0
      ? Number(schedules[cutoffIndex - 1].principalPart) + Number(schedules[cutoffIndex - 1].interestPart)
      : Number(loan.monthlyPayment);
  const originalRemainingCount = schedules.length - cutoffIndex;

  const loanCtx: LoanContext = {
    initialAmount: Number(loan.initialAmount),
    interestRate: Number(loan.interestRate),
    insuranceRate: Number(loan.insuranceRate),
    insuranceBase: loan.insuranceBase,
  };
  const scheduleCtx: ScheduleContext = { remainingBefore, currentMonthlyPayment, originalRemainingCount, effectiveDate };

  let eventInput: EventInput;
  let snappedEndDate: Date | undefined;

  if (input.eventType === "PAUSE") {
    let realEndIdx = -1;
    for (let idx = cutoffIndex; idx < schedules.length; idx++) {
      if (schedules[idx].dueDate.getTime() <= input.endDate.getTime()) realEndIdx = idx;
    }
    if (realEndIdx === -1) throw new Error("Date de fin de pause invalide.");
    snappedEndDate = schedules[realEndIdx].dueDate;
    eventInput = {
      eventType: "PAUSE",
      endDate: snappedEndDate,
      pauseMode: input.pauseMode,
      pauseImpact: input.pauseImpact,
    };
  } else if (input.eventType === "MODULATION") {
    eventInput = { eventType: "MODULATION", newPaymentAmount: input.newPaymentAmount };
  } else if (input.eventType === "REMB_ANTICIPE") {
    eventInput = { eventType: "REMB_ANTICIPE", amount: input.amount, impact: input.impact };
  } else if (input.eventType === "REVISION_TAUX") {
    eventInput = { eventType: "REVISION_TAUX", newRate: input.newRate };
  } else {
    eventInput = { eventType: "RECALAGE", realRemainingCapital: input.realRemainingCapital };
  }

  return { loan, schedules, cutoffIndex, effectiveDate, snappedEndDate, loanCtx, scheduleCtx, eventInput };
}

// §6.9 — simule un événement sans rien écrire en base : réutilise le même
// moteur de régénération que applyLoanEvent pour garantir que la
// simulation et l'application réelle produisent toujours le même résultat.
export async function simulateLoanEvent(
  loanId: string,
  input: ApplyLoanEventInput
): Promise<SimulationResult> {
  const { schedules, cutoffIndex, loanCtx, scheduleCtx, eventInput } = await resolveEventContext(loanId, input);
  const currentRemainingRows = schedules.slice(cutoffIndex).map((s) => ({
    installmentNumber: s.installmentNumber,
    dueDate: s.dueDate,
    principalPart: Number(s.principalPart),
    interestPart: Number(s.interestPart),
    insurancePart: Number(s.insurancePart),
    totalPayment: Number(s.totalPayment),
    remainingAfter: Number(s.remainingAfter),
  }));
  return simulateEvent(loanCtx, scheduleCtx, currentRemainingRows, eventInput);
}

export async function applyLoanEvent(loanId: string, input: ApplyLoanEventInput) {
  const { loan, schedules, cutoffIndex, effectiveDate, snappedEndDate, loanCtx, scheduleCtx, eventInput } =
    await resolveEventContext(loanId, input);

  const result = computeEventRegeneration(loanCtx, scheduleCtx, eventInput);
  const suspendedCount = input.eventType === "PAUSE" ? (result.phases[0]?.months ?? 0) : 0;

  return prisma.$transaction(async (tx) => {
    await tx.loanSchedule.deleteMany({
      where: { loanId, installmentNumber: { gte: schedules[cutoffIndex].installmentNumber } },
    });

    await tx.loanSchedule.createMany({
      data: result.rows.map((row, idx) => ({
        loanId,
        installmentNumber: cutoffIndex + idx + 1,
        dueDate: row.dueDate,
        status: idx < suspendedCount ? "SUSPENDU" : "PREVU",
        principalPart: row.principalPart,
        interestPart: row.interestPart,
        insurancePart: row.insurancePart,
        totalPayment: row.totalPayment,
        remainingAfter: row.remainingAfter,
        isRecalculated: true,
      })),
    });

    // Les phases à partir de la date d'effet sont remplacées ; celles
    // strictement antérieures restent (le passé reste figé).
    await tx.loanPhase.deleteMany({ where: { loanId, startDate: { gte: effectiveDate } } });
    const maxSequence = loan.phases.reduce((max, p) => Math.max(max, p.sequence), 0);
    let offset = 0;
    let sequence = maxSequence + 1;
    for (const phase of result.phases) {
      const phaseEnd = addMonths(effectiveDate, offset + phase.months - 1);
      await tx.loanPhase.create({
        data: {
          loanId,
          sequence: sequence++,
          phaseType: phase.phaseType,
          startDate: addMonths(effectiveDate, offset),
          endDate: phaseEnd,
          paymentAmount: phase.phaseType === "PALIER" ? phase.paymentAmount : null,
          capitalizeInterest: phase.phaseType === "DIFFERE_TOTAL",
        },
      });
      offset += phase.months;
    }

    const lastRow = result.rows[result.rows.length - 1];
    await tx.loan.update({
      where: { id: loanId },
      data: {
        durationMonths: cutoffIndex + result.rows.length,
        endDate: lastRow.dueDate,
        monthlyPayment: result.newMonthlyPayment,
        remainingCapital: result.startCapital,
        ...(input.eventType === "REVISION_TAUX" ? { interestRate: input.newRate } : {}),
        lastUpdatedAt: new Date(),
        ...(input.eventType === "RECALAGE" ? { lastReconciledAt: effectiveDate } : {}),
      },
    });

    const note = [input.note, result.note].filter(Boolean).join(" — ") || null;

    await tx.loanEvent.create({
      data: {
        loanId,
        eventType: input.eventType,
        effectiveDate,
        endDate: input.eventType === "PAUSE" ? snappedEndDate : null,
        amount:
          input.eventType === "MODULATION"
            ? input.newPaymentAmount
            : input.eventType === "REMB_ANTICIPE"
              ? input.amount
              : input.eventType === "RECALAGE"
                ? input.realRemainingCapital
                : null,
        newRate: input.eventType === "REVISION_TAUX" ? input.newRate : null,
        pauseMode: input.eventType === "PAUSE" ? input.pauseMode : null,
        pauseImpact:
          input.eventType === "PAUSE" ? input.pauseImpact : input.eventType === "REMB_ANTICIPE" ? input.impact : null,
        note,
      },
    });

    return { note };
  });
}
