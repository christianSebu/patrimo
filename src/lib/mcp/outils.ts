import { prisma } from "@/lib/db";
import { vueSociete, type SocieteVue, type Vue } from "@/lib/vues";
import { libelleDetenteur } from "@/lib/societes";
import type { Prisma } from "@/generated/prisma/client";
import { getNetWorthHistory, getNetWorthSnapshot, getNetWorthVariation, resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";
import { getBudgetOverview } from "@/lib/data/budget";
import { periodeBudget, type TypePeriode } from "@/lib/budget-calcul";
import { listAccountsByOwner } from "@/lib/data/accounts";
import { currentRemainingCapital } from "@/lib/data/loans";
import { listPropertiesByOwner } from "@/lib/data/properties";
import { categorizeTransaction, cleCommercant, grouperParCommercant, listCategoriesFlat } from "@/lib/data/transactions";

// Outils du serveur MCP (#35) : les calculs de l'appli, renvoyés en objets
// simples (euros au centime, dates AAAA-MM-JJ). Seul `categoriser` écrit.
// Jamais renvoyés : IBAN, connexions bancaires, adresses de wallets.

export class McpErreur extends Error {}

const euros = (n: unknown) => Math.round(Number(n) * 100) / 100;
const jour = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

function dateUtc(v: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const d = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
  if (!d || d.getUTCDate() !== Number(m![3])) throw new McpErreur(`Date attendue au format AAAA-MM-JJ : « ${v} ».`);
  return d;
}

async function detenteurs(vue: OwnerFilter) {
  const ids = await resolveOwnerIds(vue);
  return (id: string) => !ids || ids.includes(id);
}

export async function patrimoine(vue: OwnerFilter) {
  const [s, variation, historique] = await Promise.all([getNetWorthSnapshot(vue), getNetWorthVariation(vue), getNetWorthHistory(vue, 12)]);
  return {
    net: euros(s.netWorth),
    brut: euros(s.grossWorth),
    dettes: euros(s.liabilities),
    parClasseActifs: s.byAssetClass.map((c) => ({ classe: c.bucket, valeur: euros(c.value) })),
    parEnveloppe: s.byFiscalEnvelope.map((e) => ({ enveloppe: e.envelope, valeur: euros(e.value) })),
    liquide: euros(s.liquidVsLocked.liquid),
    bloque: euros(s.liquidVsLocked.locked),
    variation: { unMois: variation.variation1M, troisMois: variation.variation3M, unAn: variation.variation1Y },
    historique12Mois: historique.map((p) => ({ mois: p.month, net: euros(p.netWorth) })),
  };
}

export async function budget(vue: OwnerFilter, mois?: string, periode: TypePeriode = "mois") {
  if (mois && !/^\d{4}-(0[1-9]|1[0-2])$/.test(mois)) throw new McpErreur(`Mois attendu au format AAAA-MM : « ${mois} ».`);
  const p = periodeBudget(mois, periode);
  const b = await getBudgetOverview(vue, p);
  const agregat = (a: typeof b.actuel) => ({ revenus: euros(a.revenus), depenses: euros(a.depenses), epargne: euros(a.epargne) });
  return {
    periode: { du: jour(p.debut), auExclu: jour(p.fin), type: periode },
    ...agregat(b.actuel),
    parCategorie: b.actuel.parCategorie.map((l) => ({
      categorie: l.categoryName,
      montant: euros(l.value),
      ...(b.plafonds.has(l.categoryId) ? { plafond: euros(b.plafonds.get(l.categoryId)) } : {}),
    })),
    periodePrecedente: agregat(b.precedent),
    nonCategorisees: { nombre: b.nonCategorisees.nombre, montant: euros(b.nonCategorisees.montant) },
    misesDeCote: b.misesDeCote,
    comptesInclus: b.includedAccounts.map((a) => a.label),
  };
}

export type FiltreRecherche = {
  texte?: string;
  du?: string;
  au?: string;
  categorie?: string;
  compte?: string;
  montantMin?: number;
  montantMax?: number;
  nonCategorisees?: boolean;
  limite?: number;
};

export function filtreTransactions(f: FiltreRecherche): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {};
  if (f.texte) where.label = { contains: f.texte, mode: "insensitive" };
  if (f.du || f.au) where.bookingDate = { ...(f.du ? { gte: dateUtc(f.du) } : {}), ...(f.au ? { lte: dateUtc(f.au) } : {}) };
  if (f.montantMin !== undefined || f.montantMax !== undefined) {
    where.amount = { ...(f.montantMin !== undefined ? { gte: f.montantMin } : {}), ...(f.montantMax !== undefined ? { lte: f.montantMax } : {}) };
  }
  if (f.categorie) where.category = { name: { contains: f.categorie, mode: "insensitive" } };
  if (f.compte) where.account = { label: { contains: f.compte, mode: "insensitive" } };
  if (f.nonCategorisees) Object.assign(where, { categoryId: null, isInternalTransfer: false });
  return where;
}

type LigneTransaction = {
  date: string | null;
  libelle: string;
  montant: number;
  categorie: string | null;
  compte: string;
  virementInterne: boolean;
  miseDeCote: boolean;
};

// Total et nombre sur tout le filtre ; seules les `limite` premières lignes sont détaillées.
export function resumer(lignes: LigneTransaction[], limite: number) {
  const total = lignes.reduce((s, l) => s + Math.round(l.montant * 100), 0) / 100;
  return { nombre: lignes.length, total, transactions: lignes.slice(0, limite) };
}

export async function rechercherTransactions(f: FiltreRecherche) {
  const limite = Math.min(200, Math.max(1, f.limite ?? 50));
  const where = filtreTransactions(f); // paramètres validés avant toute requête
  const lignes = await prisma.transaction.findMany({
    where,
    orderBy: { bookingDate: "desc" },
    select: {
      bookingDate: true,
      label: true,
      amount: true,
      isInternalTransfer: true,
      miseDeCote: true,
      category: { select: { name: true } },
      account: { select: { label: true } },
    },
  });
  return resumer(
    lignes.map((t) => ({
      date: jour(t.bookingDate),
      libelle: t.label,
      montant: euros(t.amount),
      categorie: t.category?.name ?? null,
      compte: t.account.label,
      virementInterne: t.isInternalTransfer,
      miseDeCote: t.miseDeCote,
    })),
    limite
  );
}

// Champs autorisés d'un compte : rien de ce qui identifie le compte bancaire ou le wallet.
export function versCompteMcp(c: {
  label: string;
  accountType: string;
  currentBalance: unknown;
  lastValuedAt: Date | null;
  institution: { name: string };
  ownerName: string;
}) {
  return {
    nom: c.label,
    etablissement: c.institution.name,
    type: c.accountType,
    detenteur: c.ownerName,
    solde: euros(c.currentBalance),
    dateSolde: jour(c.lastValuedAt),
  };
}

export async function comptes(vue: OwnerFilter) {
  const [garder, owners] = await Promise.all([detenteurs(vue), listAccountsByOwner()]);
  return owners
    .filter((o) => garder(o.id))
    .flatMap((o) => o.accounts.filter((a) => a.isActive).map((a) => versCompteMcp({ ...a, ownerName: libelleDetenteur(o) })));
}

export async function credits(vue: OwnerFilter) {
  const garder = await detenteurs(vue);
  const prets = await prisma.loan.findMany({
    orderBy: { startDate: "desc" },
    include: {
      owner: { select: { id: true, name: true, type: true } },
      property: { select: { label: true } },
      schedules: { select: { dueDate: true, remainingAfter: true } },
    },
  });
  return prets
    .filter((l) => garder(l.owner.id))
    .map((l) => ({
      nom: l.label,
      detenteur: libelleDetenteur(l.owner),
      type: l.loanType,
      montantInitial: euros(l.initialAmount),
      capitalRestant: euros(currentRemainingCapital(l)),
      mensualite: euros(l.monthlyPayment),
      tauxAnnuel: Number(l.interestRate),
      fin: jour(l.endDate),
      bien: l.property?.label ?? null,
    }));
}

export async function biens(vue: OwnerFilter) {
  const [garder, owners] = await Promise.all([detenteurs(vue), listPropertiesByOwner()]);
  return owners
    .filter((o) => garder(o.id))
    .flatMap((o) =>
      o.properties.map((p) => ({
        nom: p.label,
        detenteur: libelleDetenteur(o),
        valeur: euros(p.currentValue),
        dateValeur: jour(p.lastValuedAt),
        credits: p.loans.map((l) => l.label),
      }))
    );
}

export async function aCategoriser(limite = 30) {
  const [pending, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: { categoryId: null, isInternalTransfer: false },
      select: { id: true, label: true, amount: true },
      orderBy: { bookingDate: "desc" },
    }),
    listCategoriesFlat(),
  ]);
  return {
    groupes: grouperParCommercant(pending, 1)
      .slice(0, Math.min(100, Math.max(1, limite)))
      .map((g) => ({ cle: g.cle, exemple: g.exempleLibelle, nombre: g.nombre, total: euros(g.total) })),
    categories: categories.map((c) => ({ id: c.id, nom: c.name, type: c.type })),
  };
}

export function idsDuGroupe(transactions: { id: string; label: string }[], cle: string): string[] {
  return transactions.filter((t) => cleCommercant(t.label) === cle).map((t) => t.id);
}

// Seule écriture du MCP : une catégorie existante sur les transactions non
// catégorisées (hors virements internes) d'un groupe de commerçant.
export async function categoriser(cle: string, categorieId: string, creerRegle: boolean) {
  const [categorie, pending] = await Promise.all([
    prisma.category.findUnique({ where: { id: categorieId }, select: { id: true } }),
    prisma.transaction.findMany({ where: { categoryId: null, isInternalTransfer: false }, select: { id: true, label: true } }),
  ]);
  if (!categorie) throw new McpErreur("Catégorie inconnue : utilisez un id renvoyé par a_categoriser.");
  const ids = idsDuGroupe(pending, cle);
  if (ids.length === 0) throw new McpErreur(`Aucune transaction non catégorisée pour « ${cle} ».`);
  // La première passe par la fonction de l'appli (règle apprise comme avec le bouton), les autres directement.
  await categorizeTransaction(ids[0], categorieId, creerRegle);
  await prisma.transaction.updateMany({ where: { id: { in: ids.slice(1) }, categoryId: null }, data: { categoryId: categorieId } });
  return { categorisees: ids.length, regleCreee: creerRegle };
}

// Vue demandée par Claude : CONSOLIDE / PERSONNEL / PROFESSIONNEL, ou le nom
// d'une société (seul ou avec sa forme, sans tenir compte de la casse).
export function vueMcp(valeur: string | undefined, societes: SocieteVue[]): Vue {
  if (!valeur) return "CONSOLIDE";
  const v = valeur.trim();
  if (v === "CONSOLIDE" || v === "PERSONNEL" || v === "PROFESSIONNEL") return v;
  const cherche = v.toLocaleLowerCase("fr");
  const societe = societes.find(
    (s) => s.name.toLocaleLowerCase("fr") === cherche || libelleDetenteur(s).toLocaleLowerCase("fr") === cherche
  );
  if (societe) return vueSociete(societe.id);
  const noms = societes.map((s) => libelleDetenteur(s)).join(", ") || "aucune société déclarée";
  throw new McpErreur(`Vue inconnue « ${valeur} ». Valeurs possibles : CONSOLIDE, PERSONNEL, PROFESSIONNEL, ou une société (${noms}).`);
}
