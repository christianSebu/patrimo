import { prisma } from "@/lib/db";
import { resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";
import {
  agregerBudget,
  dateBudgetaire,
  MARGE_SALAIRE_ANTICIPE_MS,
  type AgregatBudget,
  type Periode,
  type TransactionBudget,
} from "@/lib/budget-calcul";

// Une transaction comptée dans la période, pour le détail de chaque groupe.
// `date` est la date réelle (le budget, lui, compte un salaire du 25 au 31 le mois suivant).
export type DetailBudget = {
  id: string;
  date: Date;
  libelle: string;
  compte: string;
  montant: number;
  enAttente: boolean;
  categoryId: string;
  categorie: string;
  type: TransactionBudget["type"];
};

export type BudgetAccountSummary = {
  id: string;
  label: string;
  institutionName: string;
  includeInBudget: boolean;
};

export type BudgetOverview = {
  actuel: AgregatBudget;
  precedent: AgregatBudget;
  // Transactions de la période ignorées faute de catégorie (issue #25).
  nonCategorisees: { nombre: number; montant: number };
  details: DetailBudget[]; // période actuelle, plus récentes d'abord
  misesDeCote: number; // transactions de la période mises de côté, donc non comptées
  // Plafonds du mois (#27) — seulement en vue « mois ».
  plafonds: Map<string, number>;
  revenuAttendu: number | null;
  categoriesDepense: { id: string; name: string }[];
  includedAccounts: BudgetAccountSummary[];
  excludedAccounts: BudgetAccountSummary[];
};

const vide: AgregatBudget = { revenus: 0, depenses: 0, epargne: 0, parCategorie: [] };

// § module Budget — revenus, dépenses et épargne d'une période (#26) et de
// la période précédente, sur les seuls comptes de la vie courante, avec la
// liste des comptes pris en compte ou non pour que le filtrage reste visible.
export async function getBudgetOverview(filter: OwnerFilter, periode: Periode): Promise<BudgetOverview> {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};

  const [accounts, categoriesDepense, plafondsMois, budgetMois] = await Promise.all([
    prisma.account.findMany({ where: { ...ownerWhere, isActive: true }, include: { institution: true }, orderBy: { createdAt: "asc" } }),
    // Catégories « feuilles » de dépense : celles sur lesquelles on catégorise.
    prisma.category.findMany({ where: { type: "DEPENSE", children: { none: {} } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    periode.type === "mois" ? prisma.budgetPlafond.findMany({ where: { vue: filter, mois: periode.mois } }) : [],
    periode.type === "mois" ? prisma.budgetMois.findUnique({ where: { vue_mois: { vue: filter, mois: periode.mois } } }) : null,
  ]);

  const includedAccounts: BudgetAccountSummary[] = [];
  const excludedAccounts: BudgetAccountSummary[] = [];
  for (const a of accounts) {
    const summary = { id: a.id, label: a.label, institutionName: a.institution.name, includeInBudget: a.includeInBudget };
    (a.includeInBudget ? includedAccounts : excludedAccounts).push(summary);
  }

  const base = {
    plafonds: new Map(plafondsMois.map((p) => [p.categoryId, Number(p.montant)])),
    revenuAttendu: budgetMois ? Number(budgetMois.revenuAttendu) : null,
    categoriesDepense,
    includedAccounts,
    excludedAccounts,
  };
  const accountIds = includedAccounts.map((a) => a.id);
  if (accountIds.length === 0)
    return { ...base, actuel: vide, precedent: vide, nonCategorisees: { nombre: 0, montant: 0 }, details: [], misesDeCote: 0 };

  const misesDeCote = prisma.transaction.count({
    where: { accountId: { in: accountIds }, miseDeCote: true, bookingDate: { gte: periode.debut, lt: periode.fin } },
  });
  // Une seule requête pour la période et la précédente, réparties en mémoire
  // selon leur date budgétaire (salaire du 25 au 31 → mois suivant).
  const brutes = await prisma.transaction.findMany({
    where: {
      accountId: { in: accountIds },
      isInternalTransfer: false,
      miseDeCote: false,
      bookingDate: { gte: new Date(periode.precedente.debut.getTime() - MARGE_SALAIRE_ANTICIPE_MS), lt: periode.fin },
    },
    select: {
      id: true,
      label: true,
      enAttente: true,
      account: { select: { label: true } },
      amount: true,
      bookingDate: true,
      categoryId: true,
      category: { select: { name: true, type: true } },
    },
  });
  const transactions = brutes
    .map((t) => ({ ...t, dateReelle: t.bookingDate, bookingDate: dateBudgetaire(t.bookingDate, t.category?.name) }))
    .filter((t) => t.bookingDate.getTime() >= periode.precedente.debut.getTime() && t.bookingDate.getTime() < periode.fin.getTime());

  const dansPeriode = transactions.filter((t) => t.bookingDate.getTime() >= periode.debut.getTime());
  const versBudget = (ts: typeof transactions) =>
    agregerBudget(
      ts
        .filter((t) => t.category)
        .map((t) => ({ amount: Number(t.amount), type: t.category!.type, categoryId: t.categoryId!, categorie: t.category!.name }))
    );
  const sansCategorie = dansPeriode.filter((t) => !t.category);

  return {
    ...base,
    actuel: versBudget(dansPeriode),
    precedent: versBudget(transactions.filter((t) => t.bookingDate.getTime() < periode.debut.getTime())),
    nonCategorisees: {
      nombre: sansCategorie.length,
      montant: Math.round(sansCategorie.reduce((s, t) => s + Math.abs(Number(t.amount)), 0) * 100) / 100,
    },
    details: dansPeriode
      .filter((t) => t.category)
      .map((t) => ({
        id: t.id,
        date: t.dateReelle,
        libelle: t.label,
        compte: t.account.label,
        montant: Number(t.amount),
        enAttente: t.enAttente,
        categoryId: t.categoryId!,
        categorie: t.category!.name,
        type: t.category!.type,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime()),
    misesDeCote: await misesDeCote,
  };
}

// Plafonds du mois (#27) : un champ vide supprime le plafond, un montant le crée ou le remplace.
export async function enregistrerPlafonds(
  vue: OwnerFilter,
  mois: Date,
  plafonds: { categoryId: string; montant: number | null }[],
  revenuAttendu: number | null
) {
  await prisma.$transaction([
    ...plafonds.map((p) =>
      p.montant === null
        ? prisma.budgetPlafond.deleteMany({ where: { vue, mois, categoryId: p.categoryId } })
        : prisma.budgetPlafond.upsert({
            where: { vue_mois_categoryId: { vue, mois, categoryId: p.categoryId } },
            create: { vue, mois, categoryId: p.categoryId, montant: p.montant },
            update: { montant: p.montant },
          })
    ),
    revenuAttendu === null
      ? prisma.budgetMois.deleteMany({ where: { vue, mois } })
      : prisma.budgetMois.upsert({
          where: { vue_mois: { vue, mois } },
          create: { vue, mois, revenuAttendu },
          update: { revenuAttendu },
        }),
  ]);
}

// « Copier le mois précédent » (#27) : reprend tous les plafonds et le
// revenu attendu, en remplaçant ceux déjà saisis pour ce mois.
export async function copierMoisPrecedent(vue: OwnerFilter, mois: Date, moisPrecedent: Date) {
  const [plafonds, budgetMois] = await Promise.all([
    prisma.budgetPlafond.findMany({ where: { vue, mois: moisPrecedent } }),
    prisma.budgetMois.findUnique({ where: { vue_mois: { vue, mois: moisPrecedent } } }),
  ]);
  await enregistrerPlafonds(
    vue,
    mois,
    plafonds.map((p) => ({ categoryId: p.categoryId, montant: Number(p.montant) })),
    budgetMois ? Number(budgetMois.revenuAttendu) : null
  );
  return plafonds.length;
}
