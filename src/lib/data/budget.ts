import { prisma } from "@/lib/db";
import { addMonths } from "@/lib/loans/schedule";
import { resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export type BudgetAccountSummary = {
  id: string;
  label: string;
  institutionName: string;
  includeInBudget: boolean;
};

export type BudgetOverview = {
  revenueThisMonth: number;
  expenseThisMonth: number;
  netSavingsThisMonth: number;
  byCategory: { categoryName: string; value: number }[];
  includedAccounts: BudgetAccountSummary[];
  excludedAccounts: BudgetAccountSummary[];
  hasCategorizedTransactions: boolean;
};

// § module Budget — vue d'ensemble simple (pas de plafond par catégorie en
// V1, juste de la visibilité) : revenus/dépenses du mois calendaire en
// cours, répartition des dépenses par catégorie, et la liste des comptes
// pris en compte ou non pour que le filtrage reste transparent.
export async function getBudgetOverview(filter: OwnerFilter): Promise<BudgetOverview> {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};

  const accounts = await prisma.account.findMany({
    where: { ...ownerWhere, isActive: true },
    include: { institution: true },
    orderBy: { createdAt: "asc" },
  });

  const includedAccounts: BudgetAccountSummary[] = [];
  const excludedAccounts: BudgetAccountSummary[] = [];
  for (const a of accounts) {
    const summary: BudgetAccountSummary = {
      id: a.id,
      label: a.label,
      institutionName: a.institution.name,
      includeInBudget: a.includeInBudget,
    };
    (a.includeInBudget ? includedAccounts : excludedAccounts).push(summary);
  }

  const accountIds = includedAccounts.map((a) => a.id);
  const empty: BudgetOverview = {
    revenueThisMonth: 0,
    expenseThisMonth: 0,
    netSavingsThisMonth: 0,
    byCategory: [],
    includedAccounts,
    excludedAccounts,
    hasCategorizedTransactions: false,
  };
  if (accountIds.length === 0) return empty;

  const thisMonthStart = startOfMonth(new Date());
  const transactions = await prisma.transaction.findMany({
    where: {
      accountId: { in: accountIds },
      isInternalTransfer: false,
      bookingDate: { gte: thisMonthStart, lt: addMonths(thisMonthStart, 1) },
      categoryId: { not: null },
    },
    select: { amount: true, category: { select: { name: true, type: true } } },
  });
  if (transactions.length === 0) return empty;

  let revenueThisMonth = 0;
  let expenseThisMonth = 0;
  const byCategoryMap = new Map<string, number>();
  for (const t of transactions) {
    const amount = Number(t.amount);
    if (t.category?.type === "REVENU") {
      revenueThisMonth += amount;
    } else if (t.category?.type === "DEPENSE") {
      const abs = Math.abs(amount);
      expenseThisMonth += abs;
      const name = t.category.name;
      byCategoryMap.set(name, (byCategoryMap.get(name) ?? 0) + abs);
    }
  }

  const byCategory = [...byCategoryMap.entries()]
    .map(([categoryName, value]) => ({ categoryName, value }))
    .sort((a, b) => b.value - a.value);

  return {
    revenueThisMonth,
    expenseThisMonth,
    netSavingsThisMonth: revenueThisMonth - expenseThisMonth,
    byCategory,
    includedAccounts,
    excludedAccounts,
    hasCategorizedTransactions: true,
  };
}
