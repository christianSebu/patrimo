"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { categorizeTransaction, recategorizeUncategorized, mettreDeCote } from "@/lib/data/transactions";

export async function mettreDeCoteAction(transactionId: string, miseDeCote: boolean) {
  await exigerSession();
  await mettreDeCote(transactionId, miseDeCote);
  revalidatePath("/transactions");
  revalidatePath("/budget");
}

export async function categorizeTransactionAction(transactionId: string, formData: FormData) {
  await exigerSession();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const createRule = formData.get("createRule") === "on";
  if (!categoryId) throw new Error("Sélectionne une catégorie.");

  await categorizeTransaction(transactionId, categoryId, createRule);
  revalidatePath("/transactions");
}

export async function recategorizeAction() {
  await exigerSession();
  const matched = await recategorizeUncategorized();
  revalidatePath("/transactions");
  redirect(`/transactions?recategorized=${matched}`);
}
