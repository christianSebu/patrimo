"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { syncTransactionsForAccount, categorizeTransaction, recategorizeUncategorized, mettreDeCote } from "@/lib/data/transactions";

export async function mettreDeCoteAction(transactionId: string, miseDeCote: boolean) {
  await exigerSession();
  await mettreDeCote(transactionId, miseDeCote);
  revalidatePath("/transactions");
}

export async function syncTransactionsAction(accountId: string) {
  await exigerSession();
  try {
    await syncTransactionsForAccount(accountId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue lors de la synchronisation.";
    revalidatePath("/transactions");
    redirect(`/transactions?syncError=${encodeURIComponent(message)}`);
  }
  revalidatePath("/transactions");
  revalidatePath("/comptes");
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
