"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { categorizeTransaction, recategorizeUncategorized, mettreDeCote } from "@/lib/data/transactions";

// Les transactions s'affichent dans l'onglet de chaque compte et dans le budget.
function revaliderTransactions() {
  revalidatePath("/comptes/[id]", "page");
  revalidatePath("/budget");
}

export async function mettreDeCoteAction(transactionId: string, miseDeCote: boolean) {
  await exigerSession();
  await mettreDeCote(transactionId, miseDeCote);
  revaliderTransactions();
}

export async function categorizeTransactionAction(transactionId: string, formData: FormData) {
  await exigerSession();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const createRule = formData.get("createRule") === "on";
  if (!categoryId) throw new Error("Sélectionne une catégorie.");

  await categorizeTransaction(transactionId, categoryId, createRule);
  revaliderTransactions();
}

export async function recategorizeAction() {
  await exigerSession();
  const matched = await recategorizeUncategorized();
  revaliderTransactions();
  redirect(`/budget?recategorized=${matched}#a-categoriser`);
}
