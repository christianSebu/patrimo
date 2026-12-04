import { prisma } from "@/lib/db";
import { jourParis } from "@/lib/budget-calcul";
import { getAccountBalances } from "@/lib/enablebanking/client";
import { syncTransactionsForAccount, detectInternalTransfers } from "@/lib/data/transactions";
import { refreshCryptoBalance, refreshAccountPositions } from "@/lib/data/accounts";
import { refreshConnectionStatuses, sendExpiryWarningEmails } from "@/lib/data/connections";
import { envoyerAlertesDuMatin } from "@/lib/data/alertes";

export type SyncResult = { accountId: string; label: string; status: "ok" | "error"; detail?: string };
export type DailySyncReport = {
  accounts: SyncResult[];
  connectionsExpiringSoon: number;
  connectionsExpired: number;
  expiryEmailsSent: number;
  alertesEnvoyees: number;
};

async function syncBankAccountBalance(accountId: string, externalAccountId: string) {
  const balances = await getAccountBalances(externalAccountId);
  const balance = balances.balances[0]?.balance_amount.amount;
  if (balance === undefined) return;

  const valuationDate = jourParis(new Date());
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

// Solde puis transactions d'un compte connecté — synchro quotidienne et
// bouton « Synchroniser » de la fiche compte. La synchro quotidienne repère
// les virements internes une seule fois, après tous les comptes (audit n° 9).
export async function synchroniserCompteBancaire(accountId: string, { virements = true } = {}) {
  const { externalAccountId } = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
    select: { externalAccountId: true },
  });
  if (!externalAccountId) throw new Error("Ce compte n'est pas synchronisé via une connexion bancaire.");
  await syncBankAccountBalance(accountId, externalAccountId);
  const resultat = await syncTransactionsForAccount(accountId);
  if (virements) await detectInternalTransfers();
  return resultat;
}

// §L7/L8 — synchro quotidienne (cron Vercel) : statuts de consentement
// d'abord (§5.4 — une connexion EXPIRED ne doit plus être synchronisée,
// inutile de tenter un appel voué à l'échec), puis soldes + transactions
// des comptes bancaires connectés (DSP2), puis soldes des wallets crypto.
// Chaque compte est isolé dans son propre try/catch — une banque en panne
// ou une API crypto qui timeout ne doit jamais bloquer les autres comptes.
export async function runDailySync(): Promise<DailySyncReport> {
  const debutSynchro = new Date();
  // Séquentiel et non parallèle : sendExpiryWarningEmails lit le statut que
  // refreshConnectionStatuses vient de recalculer (ACTIVE → EXPIRING_SOON
  // possible dans le même run).
  const { expiringSoon, expired } = await refreshConnectionStatuses();
  const expiryEmailsSent = await sendExpiryWarningEmails();

  const [bankAccounts, cryptoAccounts, investmentAccountsWithPositions] = await Promise.all([
    prisma.account.findMany({
      where: {
        feedMode: "API_SYNC",
        isActive: true,
        externalAccountId: { not: null },
        connection: { status: { not: "EXPIRED" } },
      },
    }),
    // Wallets seulement : une crypto détenue sur une plateforme (sans adresse)
    // est une position, rafraîchie avec les autres ci-dessous.
    prisma.account.findMany({ where: { accountType: "CRYPTO", isActive: true, cryptoAddress: { not: null } } }),
    // PEA/assurance-vie/PER avec au moins une position ISIN saisie
    // manuellement (pas de DSP2 pour le détail des lignes) — cf.
    // src/lib/prices/boursorama.ts.
    prisma.account.findMany({
      where: { isActive: true, holdings: { some: { isin: { not: null } } } },
    }),
  ]);

  const results: SyncResult[] = [];

  for (const account of bankAccounts) {
    try {
      const { statuts } = await synchroniserCompteBancaire(account.id, { virements: false });
      results.push({ accountId: account.id, label: account.label, status: "ok", detail: statuts });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      // Loggé explicitement (pas seulement renvoyé dans le JSON de la
      // réponse) — un échec par compte n'empêche jamais le cron de répondre
      // 200, donc sans ce log l'échec reste invisible dans les logs Vercel.
      console.error(`[cron/sync] échec banque "${account.label}" (${account.id}) :`, detail);
      results.push({ accountId: account.id, label: account.label, status: "error", detail });
    }
  }

  try {
    await detectInternalTransfers();
  } catch (error) {
    console.error("[cron/sync] échec du repérage des virements internes :", error instanceof Error ? error.message : error);
  }

  for (const account of cryptoAccounts) {
    try {
      await refreshCryptoBalance(account.id);
      results.push({ accountId: account.id, label: account.label, status: "ok" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      console.error(`[cron/sync] échec crypto "${account.label}" (${account.id}) :`, detail);
      results.push({ accountId: account.id, label: account.label, status: "error", detail });
    }
  }

  for (const account of investmentAccountsWithPositions) {
    try {
      const { errors } = await refreshAccountPositions(account.id);
      if (errors.length > 0) {
        const detail = errors.map((e) => `${e.label} (${e.isin}) : ${e.detail}`).join(" · ");
        console.error(`[cron/sync] position(s) en échec pour "${account.label}" (${account.id}) :`, detail);
        results.push({ accountId: account.id, label: account.label, status: "error", detail });
      } else {
        results.push({ accountId: account.id, label: account.label, status: "ok" });
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      console.error(`[cron/sync] échec positions "${account.label}" (${account.id}) :`, detail);
      results.push({ accountId: account.id, label: account.label, status: "error", detail });
    }
  }

  // Alertes sur le téléphone (issue #36), une fois tout synchronisé ; leur
  // échec ne fait jamais échouer la synchro.
  let alertesEnvoyees = 0;
  try {
    alertesEnvoyees = await envoyerAlertesDuMatin(debutSynchro, results);
  } catch (error) {
    console.error("[cron/sync] échec des alertes :", error instanceof Error ? error.message : error);
  }

  return {
    accounts: results,
    connectionsExpiringSoon: expiringSoon,
    connectionsExpired: expired,
    expiryEmailsSent,
    alertesEnvoyees,
  };
}
