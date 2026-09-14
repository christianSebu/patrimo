import { prisma } from "@/lib/db";
import { getAccountBalances } from "@/lib/enablebanking/client";
import { syncTransactionsForAccount } from "@/lib/data/transactions";
import { refreshCryptoBalance } from "@/lib/data/accounts";

export type SyncResult = { accountId: string; label: string; status: "ok" | "error"; detail?: string };

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

async function syncBankAccountBalance(accountId: string, externalAccountId: string) {
  const balances = await getAccountBalances(externalAccountId);
  const balance = balances.balances[0]?.balance_amount.amount;
  if (balance === undefined) return;

  const valuationDate = startOfDay(new Date());
  await prisma.$transaction([
    prisma.account.update({
      where: { id: accountId },
      data: { currentBalance: Number(balance), lastValuedAt: valuationDate },
    }),
    prisma.balanceSnapshot.upsert({
      where: { accountId_valuationDate: { accountId, valuationDate } },
      update: { balance: Number(balance), source: "API" },
      create: { accountId, valuationDate, balance: Number(balance), source: "API" },
    }),
  ]);
}

// §L7 — synchro quotidienne (cron Vercel) : soldes + transactions des
// comptes bancaires connectés (DSP2), soldes des wallets crypto. Chaque
// compte est isolé dans son propre try/catch — une banque en panne ou une
// API crypto qui timeout ne doit jamais bloquer la synchro des autres
// comptes (cf. incidents de debug de la session précédente).
export async function runDailySync(): Promise<SyncResult[]> {
  const [bankAccounts, cryptoAccounts] = await Promise.all([
    prisma.account.findMany({
      where: { feedMode: "API_SYNC", isActive: true, externalAccountId: { not: null } },
    }),
    prisma.account.findMany({ where: { accountType: "CRYPTO", isActive: true } }),
  ]);

  const results: SyncResult[] = [];

  for (const account of bankAccounts) {
    try {
      await syncBankAccountBalance(account.id, account.externalAccountId!);
      await syncTransactionsForAccount(account.id);
      results.push({ accountId: account.id, label: account.label, status: "ok" });
    } catch (error) {
      results.push({
        accountId: account.id,
        label: account.label,
        status: "error",
        detail: error instanceof Error ? error.message : "Erreur inconnue.",
      });
    }
  }

  for (const account of cryptoAccounts) {
    try {
      await refreshCryptoBalance(account.id);
      results.push({ accountId: account.id, label: account.label, status: "ok" });
    } catch (error) {
      results.push({
        accountId: account.id,
        label: account.label,
        status: "error",
        detail: error instanceof Error ? error.message : "Erreur inconnue.",
      });
    }
  }

  return results;
}
