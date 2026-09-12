"use server";

import { revalidatePath } from "next/cache";
import { submitValuations, type ValuationEntry } from "@/lib/data/valuations";

export async function submitValorisationAction(formData: FormData) {
  const entries: ValuationEntry[] = [];

  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("value-") || typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (trimmed === "") continue;
    const value = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(value)) continue;
    entries.push({ accountId: key.slice("value-".length), balance: value });
  }

  await submitValuations(entries);
  revalidatePath("/valorisation");
  revalidatePath("/comptes");
}
