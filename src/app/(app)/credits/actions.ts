"use server";

import { exigerSession } from "@/lib/exiger-session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createLoan,
  updateLoanParameters,
  updateLoanMetadata,
  deleteLoan,
  applyLoanEvent,
  lireActifFinance,
  type DeferralInput,
  type PalierInput,
  type ApplyLoanEventInput,
  type CreateLoanInput,
} from "@/lib/data/loans";
import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
  LoanEventType,
  PauseMode,
  PauseImpact,
} from "@/generated/prisma/client";

function requireNumber(formData: FormData, key: string): number {
  const raw = String(formData.get(key) ?? "").replace(",", ".");
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`Champ invalide : ${key}`);
  return n;
}

function requireDate(formData: FormData, key: string): Date {
  const raw = String(formData.get(key) ?? "");
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error(`Date invalide : ${key}`);
  return d;
}

function optionalNumber(formData: FormData, key: string): number | undefined {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function parseDeferral(formData: FormData): DeferralInput | undefined {
  const type = String(formData.get("differeType") ?? "AUCUN");
  if (type !== "DIFFERE_TOTAL" && type !== "DIFFERE_PARTIEL") return undefined;
  const months = optionalNumber(formData, "differeMonths");
  if (!months || months <= 0) return undefined;
  return { phaseType: type, months: Math.round(months) };
}

function parsePalierPhases(formData: FormData): PalierInput[] {
  const phases: PalierInput[] = [];
  for (const index of [1, 2, 3]) {
    const months = optionalNumber(formData, `palier${index}Months`);
    const paymentAmount = optionalNumber(formData, `palier${index}Payment`);
    if (months && months > 0 && paymentAmount && paymentAmount > 0) {
      phases.push({ months: Math.round(months), paymentAmount });
    }
  }
  return phases;
}

function parseLoanInput(formData: FormData): CreateLoanInput {
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const loanType = String(formData.get("loanType")) as LoanType;
  const amortizationType = String(formData.get("amortizationType")) as AmortizationType;
  const rateType = String(formData.get("rateType")) as RateType;
  const insuranceBase = String(formData.get("insuranceBase")) as InsuranceBase;

  if (!ownerId || !label || !loanType || !amortizationType || !rateType || !insuranceBase) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  return {
    ownerId,
    label,
    loanType,
    amortizationType,
    rateType,
    insuranceBase,
    initialAmount: requireNumber(formData, "initialAmount"),
    interestRate: requireNumber(formData, "interestRate"),
    insuranceRate: requireNumber(formData, "insuranceRate"),
    durationMonths: Math.round(requireNumber(formData, "durationMonths")),
    startDate: requireDate(formData, "startDate"),
    firstPaymentDate: requireDate(formData, "firstPaymentDate"),
    deferral: amortizationType === "AMORTISSABLE" ? parseDeferral(formData) : undefined,
    palierPhases: amortizationType === "PALIERS" ? parsePalierPhases(formData) : undefined,
    ...lireActifFinance(String(formData.get("actifFinance") ?? "")),
  };
}

export async function createLoanAction(formData: FormData) {
  await exigerSession();
  const loan = await createLoan(parseLoanInput(formData));
  revalidatePath("/credits");
  redirect(`/credits/${loan.id}`);
}

export async function updateLoanParametersAction(loanId: string, formData: FormData) {
  await exigerSession();
  await updateLoanParameters(loanId, parseLoanInput(formData));
  revalidatePath("/credits");
  revalidatePath(`/credits/${loanId}`);
  redirect(`/credits/${loanId}`);
}

export async function updateLoanMetadataAction(loanId: string, formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const loanType = String(formData.get("loanType")) as LoanType;
  const rateType = String(formData.get("rateType")) as RateType;

  if (!ownerId || !label || !loanType || !rateType) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  const actif = lireActifFinance(String(formData.get("actifFinance") ?? ""));

  await updateLoanMetadata(loanId, { ownerId, label, loanType, rateType, ...actif });
  revalidatePath("/credits");
  revalidatePath(`/credits/${loanId}`);
  redirect(`/credits/${loanId}`);
}

export async function deleteLoanAction(loanId: string) {
  await exigerSession();
  await deleteLoan(loanId);
  revalidatePath("/credits");
  redirect("/credits");
}

export async function applyLoanEventAction(loanId: string, formData: FormData) {
  await exigerSession();
  const eventType = String(formData.get("eventType")) as LoanEventType;
  const effectiveDate = requireDate(formData, "effectiveDate");
  const note = String(formData.get("note") ?? "").trim() || undefined;

  let input: ApplyLoanEventInput;
  switch (eventType) {
    case "PAUSE":
      input = {
        eventType: "PAUSE",
        effectiveDate,
        endDate: requireDate(formData, "endDate"),
        pauseMode: String(formData.get("pauseMode")) as PauseMode,
        pauseImpact: String(formData.get("impact")) as PauseImpact,
        note,
      };
      break;
    case "MODULATION":
      input = {
        eventType: "MODULATION",
        effectiveDate,
        newPaymentAmount: requireNumber(formData, "newPaymentAmount"),
        note,
      };
      break;
    case "REMB_ANTICIPE":
      input = {
        eventType: "REMB_ANTICIPE",
        effectiveDate,
        amount: requireNumber(formData, "amount"),
        impact: String(formData.get("impact")) as "ALLONGE_DUREE" | "AUGMENTE_ECHEANCES",
        note,
      };
      break;
    case "REVISION_TAUX":
      input = {
        eventType: "REVISION_TAUX",
        effectiveDate,
        newRate: requireNumber(formData, "newRate"),
        note,
      };
      break;
    case "RECALAGE":
      input = {
        eventType: "RECALAGE",
        effectiveDate,
        realRemainingCapital: requireNumber(formData, "realRemainingCapital"),
        note,
      };
      break;
    default:
      throw new Error(`Type d'événement invalide : ${eventType}`);
  }

  await applyLoanEvent(loanId, input);
  revalidatePath(`/credits/${loanId}`);
}
