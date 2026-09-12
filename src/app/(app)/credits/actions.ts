"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createLoan, deleteLoan } from "@/lib/data/loans";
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
  });

  revalidatePath("/credits");
  redirect(`/credits/${loan.id}`);
}

export async function deleteLoanAction(loanId: string) {
  await deleteLoan(loanId);
  revalidatePath("/credits");
  redirect("/credits");
}
