"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createManualAccount,
  updateAccount,
  setAccountActive,
  deleteAccountIfEmpty,
} from "@/lib/data/accounts";
import type { AccountType, FiscalEnvelope } from "@/generated/prisma/client";

function parseOptionalNumber(value: FormDataEntryValue | null): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

export async function createAccountAction(formData: FormData) {
  const ownerId = String(formData.get("ownerId"));
  const institutionName = String(formData.get("institutionName") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const accountType = String(formData.get("accountType")) as AccountType;
  const fiscalEnvelope = String(formData.get("fiscalEnvelope")) as FiscalEnvelope;
  const initialBalance = parseOptionalNumber(formData.get("initialBalance"));

  if (!ownerId || !institutionName || !label || !accountType || !fiscalEnvelope) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  const account = await createManualAccount({
    ownerId,
    institutionName,
    label,
    accountType,
    fiscalEnvelope,
    initialBalance,
  });

  revalidatePath("/comptes");
  redirect(`/comptes/${account.id}`);
}

export async function updateAccountAction(accountId: string, formData: FormData) {
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const fiscalEnvelope = String(formData.get("fiscalEnvelope")) as FiscalEnvelope;

  if (!ownerId || !label || !fiscalEnvelope) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  await updateAccount(accountId, { ownerId, label, fiscalEnvelope });
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
}

export async function setAccountActiveAction(accountId: string, isActive: boolean) {
  await setAccountActive(accountId, isActive);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
}

export async function deleteAccountAction(accountId: string) {
  await deleteAccountIfEmpty(accountId);
  revalidatePath("/comptes");
  redirect("/comptes");
}
