"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createLoan, deleteLoan, type DeferralInput, type PalierInput } from "@/lib/data/loans";
import type {
  LoanType,
  AmortizationType,
  RateType,
  InsuranceBase,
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

export async function createLoanAction(formData: FormData) {
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const loanType = String(formData.get("loanType")) as LoanType;
  const amortizationType = String(formData.get("amortizationType")) as AmortizationType;
  const rateType = String(formData.get("rateType")) as RateType;
  const insuranceBase = String(formData.get("insuranceBase")) as InsuranceBase;

  if (!ownerId || !label || !loanType || !amortizationType || !rateType || !insuranceBase) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  const loan = await createLoan({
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
  });

  revalidatePath("/credits");
  redirect(`/credits/${loan.id}`);
}

export async function deleteLoanAction(loanId: string) {
  await deleteLoan(loanId);
  revalidatePath("/credits");
  redirect("/credits");
}
