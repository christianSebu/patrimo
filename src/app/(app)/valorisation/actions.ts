"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { submitValuations, type ValuationEntry } from "@/lib/data/valuations";
import { submitPropertyValuations, type PropertyValuationEntry } from "@/lib/data/properties";

export async function submitValorisationAction(formData: FormData) {
  await exigerSession();
  const accountEntries: ValuationEntry[] = [];
  const propertyEntries: PropertyValuationEntry[] = [];

  for (const [key, raw] of formData.entries()) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (trimmed === "") continue;
    const value = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(value)) continue;

    if (key.startsWith("value-")) {
      accountEntries.push({ accountId: key.slice("value-".length), balance: value });
    } else if (key.startsWith("propvalue-")) {
      propertyEntries.push({ propertyId: key.slice("propvalue-".length), value });
    }
  }

  await Promise.all([submitValuations(accountEntries), submitPropertyValuations(propertyEntries)]);
  revalidatePath("/valorisation");
  revalidatePath("/comptes");
  revalidatePath("/biens");
}
