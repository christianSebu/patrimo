import { cache } from "react";
import { chargerParts } from "@/lib/data/participations";
import { pondererPatrimoine } from "@/lib/participations";
import type { Vue } from "@/lib/vues";
import { prisma } from "@/lib/db";
import { remainingCapitalAt, addMonths } from "@/lib/loans/schedule";
import { valeurA } from "@/lib/historique-compte";
import { isLiquidAccountType, repartirParClasse, bucketParDefaut } from "@/lib/account-labels";
import {
  compteDansEpargnePrecaution,
  couverturePrecaution,
  depensesMensuellesMoyennes,
  MOIS_DEPENSES_PRECAUTION,
  type CouverturePrecaution,
} from "@/lib/epargne-precaution";
import { agregerBudget, debutDuMois, dateBudgetaire, MARGE_SALAIRE_ANTICIPE_MS } from "@/lib/budget-calcul";
import { performanceEnveloppe, type Performance } from "@/lib/performance";
import type { AssetBucket, FiscalEnvelope } from "@/generated/prisma/client";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type OwnerFilter = Vue;

// Détenteurs d'une vue : undefined = tous ; Professionnel = toutes les sociétés.
export async function resolveOwnerIds(filter: OwnerFilter): Promise<string[] | undefined> {
  if (filter === "CONSOLIDE") return undefined;
  const owners = await prisma.owner.findMany({
    where: filter === "PERSONNEL" ? { type: "PERSONNEL" } : { type: { not: "PERSONNEL" } },
    select: { id: true },
  });
  return owners.map((o) => o.id);
}

// CRD d'un crédit à une date donnée — 0 si le prêt n'existait pas encore
// (remainingCapitalAt renverrait sinon initialAmount, correct seulement
// pour "avant la 1ère échéance mais prêt déjà débloqué").
export function loanRemainingAt(
  loan: { startDate: Date; initialAmount: number; schedules: { dueDate: Date; remainingAfter: number }[] },
  date: Date
): number {
  if (date.getTime() < loan.startDate.getTime()) return 0;
  return remainingCapitalAt(loan.schedules, loan.initialAmount, date);
}

export type NetWorthSnapshot = {
  grossWorth: number;
  liabilities: number;
  netWorth: number;
  byAssetClass: { bucket: AssetBucket; value: number }[];
  byFiscalEnvelope: { envelope: FiscalEnvelope; value: number }[];
  byInstitution: { institutionName: string; value: number }[];
  liquidVsLocked: { liquid: number; locked: number };
  taxAdvantagedShare: number; // % du patrimoine brut hors AUCUNE/PROFESSIONNELLE
};

// Données d'un périmètre, chargées une seule fois par affichage (audit
// n° 8) : la courbe, les écarts et le patrimoine du jour relisaient chacun
// tout l'historique, soit ~19 chargements complets par tableau de bord.
// `cache` (React) partage le résultat le temps d'une requête serveur.
//
// Comptes archivés inclus (audit n° 7) : un relevé à 0 € est écrit à
// l'archivage (setAccountActive), ils comptent donc pour leur vraie valeur
// avant cette date et pour 0 après. Les exclure retirait leur argent des mois
// passés et créait de faux gains dans la courbe et les écarts.
export const chargerPatrimoine = cache(async (filter: OwnerFilter) => {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};
  const [accounts, loans, properties, otherAssets, parts] = await Promise.all([
    prisma.account.findMany({
      where: ownerWhere,
      include: {
        institution: true,
        balanceSnapshots: { select: { valuationDate: true, balance: true } },
        holdings: { include: { assetClass: true } },
      },
    }),
    prisma.loan.findMany({
      where: ownerWhere,
      include: { schedules: { select: { dueDate: true, remainingAfter: true } } },
    }),
    prisma.property.findMany({
      where: { ...ownerWhere, isActive: true },
      include: { valuations: { select: { valuationDate: true, value: true } } },
    }),
    prisma.otherAsset.findMany({
      where: { ...ownerWhere, isActive: true },
      include: { valuations: { select: { valuationDate: true, value: true } } },
    }),
    chargerParts(),
  ]);
  // Chaque société compte pour la part réelle de l'utilisateur (participations).
  return pondererPatrimoine({ accounts, loans, properties, otherAssets }, parts);
});

export async function getNetWorthSnapshot(filter: OwnerFilter, at: Date = new Date()): Promise<NetWorthSnapshot> {
  const { accounts, loans, properties, otherAssets } = await chargerPatrimoine(filter);

  let grossWorth = 0;
  // Base "actifs financiers" uniquement (hors immobilier physique, qui n'a
  // pas de notion d'enveloppe fiscale) — dénominateur de taxAdvantagedShare.
  let accountsGrossWorth = 0;
  let liquid = 0;
  let locked = 0;
  const byFiscalEnvelopeMap = new Map<FiscalEnvelope, number>();
  const byInstitutionMap = new Map<string, number>();
  const byAssetClassMap = new Map<AssetBucket, number>();

  for (const account of accounts) {
    const value = valeurA(
      account.balanceSnapshots.map((s) => ({ valuationDate: s.valuationDate, value: Number(s.balance) })),
      at
    );
    if (value === 0) continue;
    grossWorth += value;
    accountsGrossWorth += value;

    byFiscalEnvelopeMap.set(account.fiscalEnvelope, (byFiscalEnvelopeMap.get(account.fiscalEnvelope) ?? 0) + value);
    byInstitutionMap.set(account.institution.name, (byInstitutionMap.get(account.institution.name) ?? 0) + value);


    if (isLiquidAccountType(account.accountType)) liquid += value;
    else locked += value;

    const repartition = repartirParClasse(
      value,
      account.holdings.map((h) => ({ bucket: h.assetClass.bucket, valeur: Number(h.totalValue) })),
      bucketParDefaut(account.accountType)
    );
    for (const [bucket, part] of repartition) byAssetClassMap.set(bucket, (byAssetClassMap.get(bucket) ?? 0) + part);
  }

  for (const property of properties) {
    const value = valeurA(
      property.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) })),
      at
    );
    grossWorth += value;


    // Immobilier physique : toujours immobilisé (pas de notion d'enveloppe
    // fiscale ni d'établissement bancaire — n'alimente que ces deux vues).
    locked += value;
    byAssetClassMap.set("IMMOBILIER", (byAssetClassMap.get("IMMOBILIER") ?? 0) + value);
  }

  for (const asset of otherAssets) {
    const value = valeurA(
      asset.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) })),
      at
    );
    grossWorth += value;


    // Même traitement que l'immobilier physique : immobilisé, pas
    // d'enveloppe fiscale ni d'établissement bancaire.
    locked += value;
    byAssetClassMap.set("AUTRE", (byAssetClassMap.get("AUTRE") ?? 0) + value);
  }

  let liabilities = 0;
  for (const loan of loans) {
    const value = loanRemainingAt(
      {
        startDate: loan.startDate,
        initialAmount: Number(loan.initialAmount),
        schedules: loan.schedules.map((s) => ({ dueDate: s.dueDate, remainingAfter: Number(s.remainingAfter) })),
      },
      at
    );
    liabilities += value;

  }

  const nonAdvantaged = (byFiscalEnvelopeMap.get("AUCUNE") ?? 0) + (byFiscalEnvelopeMap.get("PROFESSIONNELLE") ?? 0);
  const taxAdvantagedShare =
    accountsGrossWorth > 0 ? ((accountsGrossWorth - nonAdvantaged) / accountsGrossWorth) * 100 : 0;

  return {
    grossWorth: round2(grossWorth),
    liabilities: round2(liabilities),
    netWorth: round2(grossWorth - liabilities),
    byAssetClass: [...byAssetClassMap.entries()].map(([bucket, value]) => ({ bucket, value: round2(value) })),
    byFiscalEnvelope: [...byFiscalEnvelopeMap.entries()].map(([envelope, value]) => ({ envelope, value: round2(value) })),
    byInstitution: [...byInstitutionMap.entries()].map(([institutionName, value]) => ({
      institutionName,
      value: round2(value),
    })),
    liquidVsLocked: { liquid: round2(liquid), locked: round2(locked) },
    taxAdvantagedShare: round2(taxAdvantagedShare),
  };
}

export type FinancialHealthIndicators = {
  debtRatio: number | null; // §7.3 : mensualités crédits / revenus mensuels, en %
  safetyCushionMonths: number | null; // liquidités disponibles / dépenses mensuelles moyennes (6 mois, #58)
  // Épargne de précaution (#58) : couverture comparée à l'objectif des réglages.
  precaution: (CouverturePrecaution & { liquidites: number; objectifMois: number }) | null;
  netSavingsThisMonth: number | null; // excédent : revenus − dépenses du mois en cours, hors virements internes
  // Transactions des 3 derniers mois et du mois en cours ignorées faute de catégorie (issue #25).
  nonCategorisees: number;
};

// §7.3 — nécessite des transactions catégorisées (lot L9), d'où `null`
// partout tant qu'aucune n'existe encore plutôt qu'un chiffre à zéro
// trompeur. Fenêtre glissante de 3 mois complets pour le taux d'endettement
// et le matelas de sécurité (lisse les mois irréguliers) ; l'épargne nette,
// elle, porte spécifiquement sur le mois calendaire en cours (§7.3).
export async function getFinancialHealthIndicators(filter: OwnerFilter): Promise<FinancialHealthIndicators> {
  const empty: FinancialHealthIndicators = {
    debtRatio: null,
    safetyCushionMonths: null,
    precaution: null,
    netSavingsThisMonth: null,
    nonCategorisees: 0,
  };

  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};

  // § module Budget — seuls les comptes marqués "vie de tous les jours"
  // entrent dans ces calculs (un PEA ou une SCI n'ont pas leur place dans un
  // budget courant, même s'ils appartiennent au bon détenteur).
  const accounts = await prisma.account.findMany({
    where: { ...ownerWhere, isActive: true, includeInBudget: true },
    select: { id: true, ownerId: true },
  });
  const accountIds = accounts.map((a) => a.id);
  if (accountIds.length === 0) return empty;
  // Périmètre unique des trois indicateurs (issue #29) : les détenteurs des
  // comptes du budget. En vue Consolidé, les crédits et la trésorerie de la
  // SCI ne sont donc plus rapportés aux seuls revenus du budget personnel.
  const perimetre = [...new Set(accounts.map((a) => a.ownerId))];

  const now = new Date();
  const thisMonthStart = debutDuMois(now);
  const threeMonthsAgoStart = addMonths(thisMonthStart, -3);
  // Épargne de précaution (#58) : dépenses moyennes des 6 derniers mois complets.
  const sixMonthsAgoStart = addMonths(thisMonthStart, -MOIS_DEPENSES_PRECAUTION);

  // Date budgétaire, comme la page Budget : un salaire du 25 au 31 compte le mois suivant.
  const finMois = addMonths(thisMonthStart, 1);
  const transactions = (
    await prisma.transaction.findMany({
      where: {
        accountId: { in: accountIds },
        isInternalTransfer: false,
        miseDeCote: false,
        bookingDate: { gte: new Date(sixMonthsAgoStart.getTime() - MARGE_SALAIRE_ANTICIPE_MS) },
      },
      select: { amount: true, bookingDate: true, categoryId: true, category: { select: { type: true, name: true } } },
    })
  )
    .map((t) => ({ ...t, bookingDate: dateBudgetaire(t.bookingDate, t.category?.name) }))
    .filter((t) => t.bookingDate.getTime() >= sixMonthsAgoStart.getTime() && t.bookingDate.getTime() < finMois.getTime());
  const recentes = transactions.filter((t) => t.bookingDate.getTime() >= threeMonthsAgoStart.getTime());
  const nonCategorisees = recentes.filter((t) => !t.category).length;
  if (transactions.every((t) => !t.category)) return { ...empty, nonCategorisees };

  // Même calcul que la page Budget (issue #23 : remboursements déduits).
  const versBudget = (ts: typeof transactions) =>
    agregerBudget(
      ts
        .filter((t) => t.category)
        .map((t) => ({ amount: Number(t.amount), type: t.category!.type, categoryId: t.categoryId!, categorie: t.category!.name }))
    );
  const moisComplets = transactions.filter((t) => t.bookingDate.getTime() < thisMonthStart.getTime());
  const sur3Mois = versBudget(moisComplets.filter((t) => t.bookingDate.getTime() >= threeMonthsAgoStart.getTime()));
  const sur6Mois = versBudget(moisComplets);
  const moisAvecDonnees = new Set(moisComplets.filter((t) => t.category).map((t) => debutDuMois(t.bookingDate).getTime())).size;
  const ceMois = versBudget(transactions.filter((t) => t.bookingDate.getTime() >= thisMonthStart.getTime()));

  const avgMonthlyRevenue = sur3Mois.revenus / 3;
  const depensesMensuelles = depensesMensuellesMoyennes(sur6Mois.depenses, moisAvecDonnees);

  const loans = await prisma.loan.findMany({ where: { ownerId: { in: perimetre } }, select: { id: true } });
  const loanIds = loans.map((l) => l.id);
  const currentSchedules = loanIds.length
    ? await prisma.loanSchedule.findMany({
        where: { loanId: { in: loanIds }, dueDate: { gte: thisMonthStart, lt: addMonths(thisMonthStart, 1) } },
        select: { totalPayment: true },
      })
    : [];
  const monthlyLoanPayments = currentSchedules.reduce((sum, s) => sum + Number(s.totalPayment), 0);

  const debtRatio = avgMonthlyRevenue > 0 ? round2((monthlyLoanPayments / avgMonthlyRevenue) * 100) : null;

  const comptesPrecaution = await prisma.account.findMany({
    where: { ownerId: { in: perimetre }, isActive: true },
    select: { accountType: true, currentBalance: true, inclureEpargnePrecaution: true },
  });
  const liquidites = round2(
    comptesPrecaution
      .filter((a) => compteDansEpargnePrecaution(a.accountType, a.inclureEpargnePrecaution))
      .reduce((s, a) => s + Number(a.currentBalance), 0)
  );
  const reglages = await prisma.reglagesAlertes.findUnique({ where: { id: "reglages" }, select: { objectifPrecaution: true } });
  const objectifMois = reglages?.objectifPrecaution ?? MOIS_DEPENSES_PRECAUTION;
  const couverture = couverturePrecaution(liquidites, depensesMensuelles, objectifMois);

  return {
    debtRatio,
    safetyCushionMonths: couverture?.mois ?? null,
    precaution: couverture && { ...couverture, liquidites, objectifMois },
    netSavingsThisMonth: round2(ceMois.revenus - ceMois.depenses),
    nonCategorisees,
  };
}

// Date de la plus ancienne donnée réelle (relevé de solde ou valorisation),
// null s'il n'y en a aucune.
const debutHistorique = cache(async (): Promise<Date | null> => {
  const [oldestSnapshot, oldestPropertyValuation, oldestOtherAssetValuation] = await Promise.all([
    prisma.balanceSnapshot.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.propertyValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.otherAssetValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
  ]);
  const dates = [oldestSnapshot, oldestPropertyValuation, oldestOtherAssetValuation]
    .filter((d) => d !== null)
    .map((d) => d.valuationDate.getTime());
  return dates.length > 0 ? new Date(Math.min(...dates)) : null;
});

export type NetWorthVariation = {
  current: number;
  variation1M: number | null;
  variation3M: number | null;
  variation1Y: number | null;
};

// null = pas assez d'historique pour la période (dashboard doit l'afficher
// distinctement d'une variation nulle).
export async function getNetWorthVariation(filter: OwnerFilter): Promise<NetWorthVariation> {
  const now = new Date();
  const historyStart = (await debutHistorique()) ?? now;

  const dates = {
    m1: addMonths(now, -1),
    m3: addMonths(now, -3),
    y1: addMonths(now, -12),
  };

  const current = await getNetWorthSnapshot(filter, now);
  const [m1, m3, y1] = await Promise.all([
    dates.m1.getTime() >= historyStart.getTime() ? getNetWorthSnapshot(filter, dates.m1) : null,
    dates.m3.getTime() >= historyStart.getTime() ? getNetWorthSnapshot(filter, dates.m3) : null,
    dates.y1.getTime() >= historyStart.getTime() ? getNetWorthSnapshot(filter, dates.y1) : null,
  ]);

  return {
    current: current.netWorth,
    variation1M: m1 ? round2(current.netWorth - m1.netWorth) : null,
    variation3M: m3 ? round2(current.netWorth - m3.netWorth) : null,
    variation1Y: y1 ? round2(current.netWorth - y1.netWorth) : null,
  };
}

export type NetWorthHistoryPoint = { month: string; netWorth: number };

const MONTH_LABEL = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" });

// §8.2 — courbe 12 mois du dashboard. Ne remonte jamais avant la première
// donnée réelle (BalanceSnapshot, PropertyValuation ou OtherAssetValuation) :
// un mois "plat à zéro" avant que l'app existe induirait en erreur plutôt
// que d'informer.
export async function getNetWorthHistory(filter: OwnerFilter, months = 12): Promise<NetWorthHistoryPoint[]> {
  const now = new Date();
  const historyStart = await debutHistorique();
  if (!historyStart) return [];

  // Les 12 points partagent le chargement de chargerPatrimoine : aucune requête de plus.
  const dates = Array.from({ length: months }, (_, k) => addMonths(now, k - months + 1)).filter(
    (date) => date.getTime() >= historyStart.getTime()
  );
  const snapshots = await Promise.all(dates.map((date) => getNetWorthSnapshot(filter, date)));
  return dates.map((date, k) => ({ month: MONTH_LABEL.format(date), netWorth: snapshots[k].netWorth }));
}

export type PerformancePlacements = Performance & { lignesSansPru: number; dividendesAnnee: number; annee: number };

// Carte « Placements » du tableau de bord (issue #33) : plus/moins-value
// latente de toutes les positions à PRU connu du périmètre, et dividendes
// reçus depuis le 1er janvier (transactions catégorisées « Dividendes »).
export async function getPerformancePlacements(filter: OwnerFilter): Promise<PerformancePlacements> {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};
  const annee = new Date().getFullYear();
  const [holdings, dividendes] = await Promise.all([
    prisma.holding.findMany({
      where: { isin: { not: null }, account: { ...ownerWhere, isActive: true } },
      select: { quantity: true, unitValue: true, averageCost: true },
    }),
    prisma.transaction.aggregate({
      where: {
        account: ownerWhere,
        miseDeCote: false,
        category: { name: "Dividendes" },
        bookingDate: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) },
      },
      _sum: { amount: true },
    }),
  ]);
  const perf = performanceEnveloppe(
    holdings.map((h) => ({
      quantity: h.quantity === null ? null : Number(h.quantity),
      unitValue: h.unitValue === null ? null : Number(h.unitValue),
      averageCost: h.averageCost === null ? null : Number(h.averageCost),
    }))
  );
  return { ...perf, dividendesAnnee: round2(Number(dividendes._sum.amount ?? 0)), annee };
}
