import { prisma } from "@/lib/db";
import { remainingCapitalAt, addMonths } from "@/lib/loans/schedule";
import { isLiquidAccountType, estEpargneDePrecaution, repartirParClasse, bucketParDefaut } from "@/lib/account-labels";
import { agregerBudget, debutDuMois, dateBudgetaire, MARGE_SALAIRE_ANTICIPE_MS } from "@/lib/budget-calcul";
import { performanceEnveloppe, type Performance } from "@/lib/performance";
import type { AssetBucket, FiscalEnvelope, OwnerType } from "@/generated/prisma/client";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type OwnerFilter = "PERSONNEL" | "PROFESSIONNEL" | "CONSOLIDE";

export async function resolveOwnerIds(filter: OwnerFilter): Promise<string[] | undefined> {
  if (filter === "CONSOLIDE") return undefined;
  const types: OwnerType[] = filter === "PERSONNEL" ? ["PERSONNEL"] : ["EURL", "SCI"];
  const owners = await prisma.owner.findMany({ where: { type: { in: types } } });
  return owners.map((o) => o.id);
}

// Valeur d'un compte à une date donnée : dernier BALANCE_SNAPSHOT <= date.
// 0 si aucun (compte pas encore valorisé, ou pas encore existant, à cette date).
function accountValueAt(snapshots: { valuationDate: Date; balance: number }[], date: Date): number {
  const past = snapshots
    .filter((s) => s.valuationDate.getTime() <= date.getTime())
    .sort((a, b) => b.valuationDate.getTime() - a.valuationDate.getTime());
  return past.length > 0 ? past[0].balance : 0;
}

// Même principe pour un bien immobilier : dernière PROPERTY_VALUATION <= date.
function propertyValueAt(valuations: { valuationDate: Date; value: number }[], date: Date): number {
  const past = valuations
    .filter((v) => v.valuationDate.getTime() <= date.getTime())
    .sort((a, b) => b.valuationDate.getTime() - a.valuationDate.getTime());
  return past.length > 0 ? past[0].value : 0;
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
  byOwner: { ownerId: string; ownerName: string; netWorth: number }[];
  byInstitution: { institutionName: string; value: number }[];
  liquidVsLocked: { liquid: number; locked: number };
  taxAdvantagedShare: number; // % du patrimoine brut hors AUCUNE/PROFESSIONNELLE
};

export async function getNetWorthSnapshot(filter: OwnerFilter, at: Date = new Date()): Promise<NetWorthSnapshot> {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};

  const accounts = await prisma.account.findMany({
    where: { ...ownerWhere, isActive: true },
    include: {
      owner: true,
      institution: true,
      balanceSnapshots: { select: { valuationDate: true, balance: true } },
      holdings: { include: { assetClass: true } },
    },
  });

  const loans = await prisma.loan.findMany({
    where: ownerWhere,
    include: { owner: true, schedules: { select: { dueDate: true, remainingAfter: true } } },
  });

  const properties = await prisma.property.findMany({
    where: { ...ownerWhere, isActive: true },
    include: { owner: true, valuations: { select: { valuationDate: true, value: true } } },
  });

  const otherAssets = await prisma.otherAsset.findMany({
    where: { ...ownerWhere, isActive: true },
    include: { owner: true, valuations: { select: { valuationDate: true, value: true } } },
  });

  let grossWorth = 0;
  // Base "actifs financiers" uniquement (hors immobilier physique, qui n'a
  // pas de notion d'enveloppe fiscale) — dénominateur de taxAdvantagedShare.
  let accountsGrossWorth = 0;
  let liquid = 0;
  let locked = 0;
  const byFiscalEnvelopeMap = new Map<FiscalEnvelope, number>();
  const byInstitutionMap = new Map<string, number>();
  const byOwnerMap = new Map<string, { name: string; net: number }>();
  const byAssetClassMap = new Map<AssetBucket, number>();

  for (const account of accounts) {
    const value = accountValueAt(
      account.balanceSnapshots.map((s) => ({ valuationDate: s.valuationDate, balance: Number(s.balance) })),
      at
    );
    grossWorth += value;
    accountsGrossWorth += value;

    byFiscalEnvelopeMap.set(account.fiscalEnvelope, (byFiscalEnvelopeMap.get(account.fiscalEnvelope) ?? 0) + value);
    byInstitutionMap.set(account.institution.name, (byInstitutionMap.get(account.institution.name) ?? 0) + value);

    const ownerEntry = byOwnerMap.get(account.ownerId) ?? { name: account.owner.name, net: 0 };
    ownerEntry.net += value;
    byOwnerMap.set(account.ownerId, ownerEntry);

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
    const value = propertyValueAt(
      property.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) })),
      at
    );
    grossWorth += value;

    const ownerEntry = byOwnerMap.get(property.ownerId) ?? { name: property.owner.name, net: 0 };
    ownerEntry.net += value;
    byOwnerMap.set(property.ownerId, ownerEntry);

    // Immobilier physique : toujours immobilisé (pas de notion d'enveloppe
    // fiscale ni d'établissement bancaire — n'alimente que ces deux vues).
    locked += value;
    byAssetClassMap.set("IMMOBILIER", (byAssetClassMap.get("IMMOBILIER") ?? 0) + value);
  }

  for (const asset of otherAssets) {
    const value = propertyValueAt(
      asset.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) })),
      at
    );
    grossWorth += value;

    const ownerEntry = byOwnerMap.get(asset.ownerId) ?? { name: asset.owner.name, net: 0 };
    ownerEntry.net += value;
    byOwnerMap.set(asset.ownerId, ownerEntry);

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

    const ownerEntry = byOwnerMap.get(loan.ownerId) ?? { name: loan.owner.name, net: 0 };
    ownerEntry.net -= value;
    byOwnerMap.set(loan.ownerId, ownerEntry);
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
    byOwner: [...byOwnerMap.entries()].map(([ownerId, v]) => ({ ownerId, ownerName: v.name, netWorth: round2(v.net) })),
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
  safetyCushionMonths: number | null; // liquidités disponibles / dépenses mensuelles moyennes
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
  const empty: FinancialHealthIndicators = { debtRatio: null, safetyCushionMonths: null, netSavingsThisMonth: null, nonCategorisees: 0 };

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

  // Date budgétaire, comme la page Budget : un salaire du 25 au 31 compte le mois suivant.
  const finMois = addMonths(thisMonthStart, 1);
  const transactions = (
    await prisma.transaction.findMany({
      where: {
        accountId: { in: accountIds },
        isInternalTransfer: false,
        miseDeCote: false,
        bookingDate: { gte: new Date(threeMonthsAgoStart.getTime() - MARGE_SALAIRE_ANTICIPE_MS) },
      },
      select: { amount: true, bookingDate: true, categoryId: true, category: { select: { type: true, name: true } } },
    })
  )
    .map((t) => ({ ...t, bookingDate: dateBudgetaire(t.bookingDate, t.category?.name) }))
    .filter((t) => t.bookingDate.getTime() >= threeMonthsAgoStart.getTime() && t.bookingDate.getTime() < finMois.getTime());
  const nonCategorisees = transactions.filter((t) => !t.category).length;
  if (transactions.length === nonCategorisees) return { ...empty, nonCategorisees };

  // Même calcul que la page Budget (issue #23 : remboursements déduits).
  const versBudget = (ts: typeof transactions) =>
    agregerBudget(
      ts
        .filter((t) => t.category)
        .map((t) => ({ amount: Number(t.amount), type: t.category!.type, categoryId: t.categoryId!, categorie: t.category!.name }))
    );
  const sur3Mois = versBudget(transactions.filter((t) => t.bookingDate.getTime() < thisMonthStart.getTime()));
  const ceMois = versBudget(transactions.filter((t) => t.bookingDate.getTime() >= thisMonthStart.getTime()));

  const avgMonthlyRevenue = sur3Mois.revenus / 3;
  const avgMonthlyExpense = sur3Mois.depenses / 3;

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
    select: { accountType: true, currentBalance: true },
  });
  const epargnePrecaution = comptesPrecaution
    .filter((a) => estEpargneDePrecaution(a.accountType))
    .reduce((s, a) => s + Number(a.currentBalance), 0);
  const safetyCushionMonths = avgMonthlyExpense > 0 ? round2(epargnePrecaution / avgMonthlyExpense) : null;

  return {
    debtRatio,
    safetyCushionMonths,
    netSavingsThisMonth: round2(ceMois.revenus - ceMois.depenses),
    nonCategorisees,
  };
}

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
  const [oldestSnapshot, oldestPropertyValuation, oldestOtherAssetValuation] = await Promise.all([
    prisma.balanceSnapshot.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.propertyValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.otherAssetValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
  ]);
  const candidates = [
    oldestSnapshot?.valuationDate,
    oldestPropertyValuation?.valuationDate,
    oldestOtherAssetValuation?.valuationDate,
  ].filter((d): d is Date => d !== undefined);
  const historyStart = candidates.length > 0 ? new Date(Math.min(...candidates.map((d) => d.getTime()))) : now;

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
  const [oldestSnapshot, oldestPropertyValuation, oldestOtherAssetValuation] = await Promise.all([
    prisma.balanceSnapshot.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.propertyValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
    prisma.otherAssetValuation.findFirst({ orderBy: { valuationDate: "asc" } }),
  ]);
  const candidates = [
    oldestSnapshot?.valuationDate,
    oldestPropertyValuation?.valuationDate,
    oldestOtherAssetValuation?.valuationDate,
  ].filter((d): d is Date => d !== undefined);
  if (candidates.length === 0) return [];
  const historyStart = new Date(Math.min(...candidates.map((d) => d.getTime())));

  const points: NetWorthHistoryPoint[] = [];
  // Séquentiel plutôt que Promise.all : chaque getNetWorthSnapshot fait déjà
  // plusieurs requêtes, éviter de saturer le pool de connexions Neon pour
  // 12 points d'un coup.
  for (let i = months - 1; i >= 0; i--) {
    const date = addMonths(now, -i);
    if (date.getTime() < historyStart.getTime()) continue;
    const snapshot = await getNetWorthSnapshot(filter, date);
    points.push({ month: MONTH_LABEL.format(date), netWorth: snapshot.netWorth });
  }
  return points;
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
