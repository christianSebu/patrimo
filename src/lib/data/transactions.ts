import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { getAccountTransactions } from "@/lib/enablebanking/client";
import type { EbTransaction } from "@/lib/enablebanking/client";
import { memeLibelle, normaliserLibelle } from "@/lib/data/doublons";
import { profondeurSynchro } from "@/lib/data/fenetre-synchro";

// §7.4 — ordre d'application : règles USER (priorité utilisateur haute)
// avant les règles DEFAULT livrées avec l'app, priority desc au sein d'une
// même source. Premier motif qui matche gagne.
export async function loadRulesOrdered() {
  const rules = await prisma.categorizationRule.findMany({ orderBy: { priority: "desc" } });
  const user = rules.filter((r) => r.source === "USER");
  const def = rules.filter((r) => r.source === "DEFAULT");
  return [...user, ...def];
}

// Teste le motif contre le libellé ET le tiers : certaines transactions ont
// un libellé générique côté banque ("CB ***1234") mais un tiers exploitable.
// Une règle à montant max ne vaut que jusqu'à ce montant (valeur absolue) :
// au-delà, la règle suivante s'applique.
export function matchTransaction(
  rules: { pattern: string; categoryId: string; montantMax?: Prisma.Decimal | number | null }[],
  transaction: { label: string; counterparty?: string | null; amount: Prisma.Decimal | number }
): string | null {
  for (const rule of rules) {
    if (rule.montantMax != null && Math.abs(Number(transaction.amount)) > Number(rule.montantMax)) continue;
    try {
      const regex = new RegExp(rule.pattern, "i");
      if (regex.test(transaction.label) || (transaction.counterparty && regex.test(transaction.counterparty))) {
        return rule.categoryId;
      }
    } catch {
      // pattern invalide (édité à la main en base) — ignoré plutôt que de
      // faire échouer toute la synchronisation pour une règle cassée.
    }
  }
  return null;
}

// Statut Enable Banking : PDNG/HOLD/SCHD pas encore comptabilisée ;
// CNCL/RJCT annulée ou rejetée, ignorée (sinon elle restait en dépense).
const STATUTS_EN_ATTENTE = new Set(["PDNG", "HOLD", "SCHD"]);
const STATUTS_IGNORES = new Set(["CNCL", "RJCT"]);

// `banqueDateLaCompta` : la réponse contient au moins une date de
// comptabilisation — chez une telle banque, une opération sans en avoir une
// n'est pas encore comptabilisée (achats de la carte à débit différé CM
// avant le relevé, virements instantanés du jour).
// Certaines banques renvoient des opérations datées du 01/01/1970 (date
// factice) : une date d'avant 2000 est traitée comme absente.
const datePlausible = (d?: string) => (d && d >= "2000-01-01" ? d : undefined);

export function mapEbTransaction(accountId: string, t: EbTransaction, banqueDateLaCompta: boolean) {
  const dateCompta = datePlausible(t.booking_date);
  const dateStr = dateCompta ?? datePlausible(t.transaction_date);
  // Sans date : aujourd'hui à minuit UTC, comme la colonne @db.Date. Avec
  // l'heure (ancien `new Date()`), la clé de repli changeait à chaque synchro
  // et l'opération était réinsérée (virements CM en 5 exemplaires le 02/12).
  const date = new Date(dateStr ?? new Date().toISOString().slice(0, 10));
  const isCredit = t.credit_debit_indicator === "CRDT";
  const rawAmount = Number(t.transaction_amount.amount);
  // Convention Patrimo : montant signé, positif = entrée, négatif = sortie
  // (permet de sommer revenus/dépenses directement sans relire l'indicateur).
  const amount = isCredit ? Math.abs(rawAmount) : -Math.abs(rawAmount);
  const label = t.remittance_information?.join(" ").trim() || t.creditor?.name || t.debtor?.name || "Transaction";
  // Le tiers est la contrepartie du flux : le débiteur pour un crédit reçu,
  // le créditeur pour un débit payé.
  const counterparty = (isCredit ? t.debtor?.name : t.creditor?.name) ?? null;

  return {
    accountId,
    externalId: t.transaction_id,
    bookingDate: date,
    valueDate: date,
    amount,
    currency: t.transaction_amount.currency,
    label,
    counterparty,
    enAttente: STATUTS_EN_ATTENTE.has(t.status ?? "") || (banqueDateLaCompta && !dateCompta),
  };
}

// Ce que la banque envoie vraiment (statut, date de comptabilisation),
// rendu dans la réponse du cron : l'API de prod n'est pas lisible en local.
export function resumeStatuts(transactions: EbTransaction[]): string {
  const n = new Map<string, number>();
  for (const t of transactions) {
    const cle = `${t.status ?? "sans statut"}${t.booking_date ? "" : " sans date compta"}${t.transaction_date ? "" : " sans date d'opération"}`;
    n.set(cle, (n.get(cle) ?? 0) + 1);
  }
  return [...n].map(([cle, nb]) => `${cle} : ${nb}`).join(" · ");
}

// Montant normalisé à 2 décimales : la colonne est un Decimal en base et un
// number à l'import — comparés tels quels, -12.5 et Decimal("-12.50") ne se
// reconnaissaient pas (doublon à chaque sync, commit 93e2c9b).
export function cleRepli(date: Date, montant: number | Prisma.Decimal, libelle: string): string {
  return `${date.toISOString()}|${new Prisma.Decimal(montant).toFixed(2)}|${libelle}`;
}

export type CleTransaction = { externalId?: string | null; bookingDate: Date; amount: number | Prisma.Decimal; label: string };

// Transactions reçues absentes de la base : par externalId quand la banque en
// fournit un, sinon par jour + montant puis libellé équivalent (aucune de nos
// banques n'envoie d'id). La banque renvoie parfois la même opération sous deux
// libellés (espaces en trop, provisoire puis définitif avec la référence) :
// memeLibelle les reconnaît. Chaque ligne en base ne reconnaît qu'une reçue :
// deux achats identiques le même jour restent deux transactions — fréquent sur
// une carte à débit différé, où tout est daté du relevé.
export function aInserer<T extends CleTransaction>(recues: T[], existantes: CleTransaction[]): T[] {
  const cleJour = (t: CleTransaction) => `${t.bookingDate.toISOString()}|${new Prisma.Decimal(t.amount).toFixed(2)}`;
  const ids = new Set(existantes.map((e) => e.externalId).filter(Boolean));
  const enBase = new Map<string, string[]>(); // libellés pas encore reconnus, par jour + montant
  for (const e of existantes) {
    if (e.externalId) continue;
    const cle = cleJour(e);
    enBase.set(cle, [...(enBase.get(cle) ?? []), e.label]);
  }
  const retenues = new Map<string, string[]>(); // libellés insérés dans ce lot, par jour + montant

  return recues.filter((t) => {
    if (t.externalId) {
      if (ids.has(t.externalId)) return false;
      ids.add(t.externalId);
      return true;
    }
    const cle = cleJour(t);
    const libelles = enBase.get(cle) ?? [];
    const normalise = normaliserLibelle(t.label);
    let i = libelles.findIndex((l) => normaliserLibelle(l) === normalise);
    if (i < 0) i = libelles.findIndex((l) => memeLibelle(l, t.label));
    if (i >= 0) {
      libelles.splice(i, 1);
      return false;
    }
    // Provisoire et définitif reçus ensemble : un seul gardé. Deux libellés
    // identiques restent deux achats.
    const dejaRetenues = retenues.get(cle) ?? [];
    if (dejaRetenues.some((l) => normaliserLibelle(l) !== normalise && memeLibelle(l, t.label))) return false;
    retenues.set(cle, [...dejaRetenues, t.label]);
    return true;
  });
}

// §L7/L9 — récupère les transactions Enable Banking d'un compte API_SYNC,
// insère les nouvelles puis les catégorise via les règles. Suit la
// pagination continuation_key, plafonnée par sécurité.
//
// Fenêtre (fenetre-synchro.ts) : 1 an au premier chargement du compte (ou
// avec `complet`), 45 jours ensuite. BoursoBank et Crédit Agricole refusent
// au-delà de 90 jours hors authentification récente (422
// WRONG_TRANSACTIONS_PERIOD) : repli à 89 jours quand plus était demandé.
const PROFONDEUR_REPLI_JOURS = 89;

async function recupererTransactions(externalAccountId: string, jours: number) {
  const dateFrom = new Date(Date.now() - jours * 86_400_000).toISOString().slice(0, 10);
  const all: EbTransaction[] = [];
  let continuationKey: string | undefined;
  for (let page = 0; page < 20; page++) {
    const { transactions, continuation_key } = await getAccountTransactions(externalAccountId, { continuationKey, dateFrom });
    all.push(...transactions);
    if (!continuation_key) break;
    continuationKey = continuation_key;
  }
  return all;
}

export async function syncTransactionsForAccount(accountId: string, { complet = false }: { complet?: boolean } = {}) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
  if (account.feedMode !== "API_SYNC" || !account.externalAccountId) {
    throw new Error("Ce compte n'est pas synchronisé via une connexion bancaire.");
  }
  const uid = account.externalAccountId;

  const profondeur = profondeurSynchro(await prisma.transaction.count({ where: { accountId } }), complet);
  const all = await recupererTransactions(uid, profondeur).catch((error: unknown) =>
    String(error).includes("WRONG_TRANSACTIONS_PERIOD") && profondeur > PROFONDEUR_REPLI_JOURS
      ? recupererTransactions(uid, PROFONDEUR_REPLI_JOURS)
      : Promise.reject(error)
  );
  const banqueDateLaCompta = all.some((t) => t.booking_date);
  const recues = all
    .filter((t) => !STATUTS_IGNORES.has(t.status ?? ""))
    .map((t) => mapEbTransaction(accountId, t, banqueDateLaCompta));

  // Les opérations en attente sont remplacées par celles que la banque
  // renvoie aujourd'hui : la carte à débit différé CM date un achat du jour
  // où il est fait, puis le comptabilise à la date du relevé — gardé, il
  // comptait deux fois. Supprimées seulement après une lecture réussie ; la
  // catégorie et la mise de côté réglées à la main suivent l'opération qui
  // revient avec la même clé (encore en attente, ou comptabilisée le même jour).
  //
  // Transactions déjà en base chargées une seule fois (issue #17) : une
  // requête par transaction reçue, sur 1 an de fenêtre, approchait la limite
  // de 60 s du cron. Déjà importée = jamais ré-catégorisée ici, pour ne pas
  // écraser une correction manuelle faite entre-temps.
  const [rules, enAttente, existantes] = await Promise.all([
    loadRulesOrdered(),
    prisma.transaction.findMany({
      where: { accountId, enAttente: true },
      select: { bookingDate: true, amount: true, label: true, categoryId: true, miseDeCote: true },
    }),
    prisma.transaction.findMany({
      where: { accountId, enAttente: false },
      select: { externalId: true, bookingDate: true, amount: true, label: true },
    }),
  ]);
  const reglagesEnAttente = new Map(
    enAttente.map((t) => [cleRepli(t.bookingDate, t.amount, t.label), { categoryId: t.categoryId, miseDeCote: t.miseDeCote }])
  );
  const nouvelles = aInserer(recues, existantes).map((mapped) => {
    const reglage = reglagesEnAttente.get(cleRepli(mapped.bookingDate, mapped.amount, mapped.label));
    return {
      ...mapped,
      categoryId: reglage?.categoryId ?? matchTransaction(rules, mapped),
      miseDeCote: reglage?.miseDeCote ?? false,
    };
  });
  // Suppression des opérations en attente et insertion d'un seul bloc (audit
  // n° 4) : coupée entre les deux, la synchro perdait les opérations en
  // attente et leurs réglages manuels, gardés seulement en mémoire.
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { accountId, enAttente: true } }),
    prisma.transaction.createMany({ data: nouvelles }),
  ]);
  const created = nouvelles.length;

  // Virements internes : repérés par l'appelant, une fois pour tous les comptes (audit n° 9).
  return { fetched: all.length, created, statuts: resumeStatuts(all) };
}

// §7.4 point 3 — appariement montant opposé (±0,01€) ±3 jours entre deux
// comptes différents d'un MÊME détenteur. Entre détenteurs (EURL → compte
// perso), ce n'est pas un virement interne : c'est un salaire ou un
// dividende pour l'un, une charge pour l'autre — l'apparier l'excluait du budget.
type CandidatVirement = { id: string; accountId: string; ownerId: string; amount: number | Prisma.Decimal; bookingDate: Date };

export function apparierVirements(candidates: CandidatVirement[]): [string, string][] {
  const paires: [string, string][] = [];
  const used = new Set<string>();
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (used.has(a.id)) continue;
    for (let j = i + 1; j < candidates.length; j++) {
      const b = candidates[j];
      if (used.has(b.id) || b.accountId === a.accountId || b.ownerId !== a.ownerId) continue;
      if (Math.abs(Number(a.amount) + Number(b.amount)) > 0.01) continue;
      const daysApart = Math.abs(a.bookingDate.getTime() - b.bookingDate.getTime()) / 86_400_000;
      if (daysApart > 3) continue;

      used.add(a.id);
      used.add(b.id);
      paires.push([a.id, b.id]);
      break;
    }
  }
  return paires;
}

// Fenêtre de 30 jours (issue #19) : sans elle, chaque synchro repassait sur
// toutes les transactions jamais appariées depuis le début (O(n²), une fois
// par compte). Un virement interne arrive sur l'autre compte en 3 jours au
// plus, 30 jours couvrent largement un retard de synchro.
const FENETRE_VIREMENTS_JOURS = 30;

export async function detectInternalTransfers() {
  const transferCategory = await prisma.category.findFirst({ where: { type: "TRANSFERT" } });
  const candidates = await prisma.transaction.findMany({
    where: {
      isInternalTransfer: false,
      bookingDate: { gte: new Date(Date.now() - FENETRE_VIREMENTS_JOURS * 86_400_000) },
    },
    select: { id: true, accountId: true, amount: true, bookingDate: true, account: { select: { ownerId: true } } },
  });

  const paires = apparierVirements(candidates.map((c) => ({ ...c, ownerId: c.account.ownerId })));
  for (const ids of paires) {
    await prisma.transaction.updateMany({ where: { id: { in: ids } }, data: { isInternalTransfer: true } });
    // Une catégorie déjà présente (souvent corrigée à la main) n'est jamais
    // écrasée : le budget exclut de toute façon les virements internes via
    // isInternalTransfer, la catégorie Transfert n'est qu'un libellé.
    if (transferCategory) {
      await prisma.transaction.updateMany({
        where: { id: { in: ids }, categoryId: null },
        data: { categoryId: transferCategory.id },
      });
    }
  }
  return paires.length;
}

export async function listCategoriesFlat() {
  return prisma.category.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] });
}

export async function mettreDeCote(transactionId: string, miseDeCote: boolean) {
  await prisma.transaction.update({ where: { id: transactionId }, data: { miseDeCote } });
}

export type TransactionFilters = {
  accountId?: string;
  categoryId?: string;
  uncategorizedOnly?: boolean;
  miseDeCoteOnly?: boolean;
};

export async function listTransactions(filters: TransactionFilters = {}) {
  return prisma.transaction.findMany({
    where: {
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.uncategorizedOnly ? { categoryId: null, isInternalTransfer: false } : {}),
      ...(filters.miseDeCoteOnly ? { miseDeCote: true } : {}),
    },
    include: { account: true, category: true },
    orderBy: { bookingDate: "desc" },
    take: 300,
  });
}

const echapperRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Noms de mois : changent d'un libellé à l'autre (« REMUNERATION JUILLET »,
// « LOYER OCTOBRE ») comme une date — une règle apprise sur l'un ne valait
// sinon que pour ce mois-là.
const MOIS = [
  "JANVIER", "FEVRIER", "FÉVRIER", "MARS", "AVRIL", "MAI", "JUIN", "JUILLET",
  "AOUT", "AOÛT", "SEPTEMBRE", "OCTOBRE", "NOVEMBRE", "DECEMBRE", "DÉCEMBRE",
];
const estMois = (mot: string) => MOIS.includes(mot.toUpperCase().replace(/[.,;:]$/, ""));
// Ce qui peut s'intercaler entre deux mots stables : un mot à chiffres ou un mois.
const MOT_VARIABLE = `(?:\\S*\\d\\S*|(?:${MOIS.join("|")})[.,;:]?)`;

// Mots du libellé qui ne bougent pas d'un mois à l'autre : tout mot contenant
// un chiffre (date, n° de carte, référence, montant) ou un nom de mois est retiré.
function motsStables(label: string): string[] {
  return label.split(/\s+/).filter((m) => m && !/\d/.test(m) && !estMois(m));
}

// Mots trop génériques pour identifier un commerçant à eux seuls : une règle
// « PAIEMENT CB PARIS » attraperait toutes les dépenses par carte à Paris.
const MOTS_GENERIQUES = new Set([
  "PAIEMENT", "PAIEM", "CB", "CARTE", "PSC", "PRLV", "PRELEVEMENT", "SEPA", "VIR", "VIREMENT", "RETRAIT", "DAB",
  "FACT", "FACTURE", "ECH", "PARIS", "EUR", "DONT", "TVA", "DU", "DE", "LA", "LE", "LES", "DES", "ET",
]);

// Clé d'un commerçant pour regrouper ses transactions (vue « à catégoriser ») :
// deux libellés qui ne diffèrent que par leurs dates/numéros ont la même clé.
export function cleCommercant(label: string): string {
  const mots = motsStables(label);
  return (mots.length > 0 ? mots.join(" ") : label).toUpperCase();
}

// Motif de règle appris d'une correction manuelle : les mots stables dans
// l'ordre, en tolérant entre eux les mots à chiffres qui changent à chaque
// opération. Repli sur le libellé exact si rien de distinctif ne reste.
export function motifDepuisLibelle(label: string): string {
  const mots = motsStables(label);
  const distinctifs = mots.filter((m) => m.length >= 3 && !MOTS_GENERIQUES.has(m.toUpperCase()));
  if (distinctifs.length === 0) return echapperRegex(label);
  return mots.map(echapperRegex).join(`\\s+(?:${MOT_VARIABLE}\\s+)*`);
}

// Transactions non catégorisées (hors virements internes) regroupées par
// commerçant, les plus fréquents d'abord — catégoriser l'exemple d'un groupe
// avec « règle » cochée catégorise tout le groupe (recategorizeUncategorized).
export async function listGroupesACategoriser(limite = 30) {
  const pending = await prisma.transaction.findMany({
    where: { categoryId: null, isInternalTransfer: false },
    select: { id: true, label: true, amount: true },
    orderBy: { bookingDate: "desc" },
  });
  return grouperParCommercant(pending, 2).slice(0, limite);
}

// Transactions non catégorisées regroupées par commerçant (cleCommercant), les
// plus nombreuses d'abord. minimum = 2 pour la page Budget, 1 pour le MCP.
export function grouperParCommercant(pending: { id: string; label: string; amount: Prisma.Decimal | number }[], minimum: number) {
  const groupes = new Map<string, { cle: string; exempleId: string; exempleLibelle: string; nombre: number; total: number }>();
  for (const t of pending) {
    const cle = cleCommercant(t.label);
    const g = groupes.get(cle);
    if (g) {
      g.nombre++;
      g.total += Number(t.amount);
    } else {
      groupes.set(cle, { cle, exempleId: t.id, exempleLibelle: t.label, nombre: 1, total: Number(t.amount) });
    }
  }
  return [...groupes.values()]
    .filter((g) => g.nombre >= minimum)
    .sort((a, b) => b.nombre - a.nombre);
}

// §7.4 fin — catégorisation manuelle, avec apprentissage optionnel : crée
// une règle USER à partir des mots stables du libellé (motifDepuisLibelle),
// pour que les prochaines transactions du même commerçant se catégorisent
// seules. La règle est aussi appliquée tout de suite aux autres
// transactions non catégorisées déjà en base (sinon elle ne vaudrait que
// pour les prochaines synchros, et le backlog resterait à traiter à la main).
export async function categorizeTransaction(transactionId: string, categoryId: string, createRule: boolean) {
  const transaction = await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } });
  await prisma.transaction.update({
    where: { id: transactionId },
    data: { categoryId, isInternalTransfer: false },
  });

  if (createRule) {
    const pattern = motifDepuisLibelle(transaction.label);
    const existing = await prisma.categorizationRule.findFirst({ where: { pattern, source: "USER" } });
    if (!existing) {
      await prisma.categorizationRule.create({
        data: { pattern, categoryId, source: "USER", priority: 100 },
      });
    }
    await recategorizeUncategorized();
  }
}

// Rejoue l'ensemble des règles actuelles sur les transactions non
// catégorisées déjà en base (hors virements internes) — utile après l'ajout
// d'une règle (voir categorizeTransaction) ou après un élargissement des
// règles par défaut (seed), pour rattraper le backlog sans repasser dessus
// à la main.
export async function recategorizeUncategorized(): Promise<number> {
  const rules = await loadRulesOrdered();
  const pending = await prisma.transaction.findMany({
    where: { categoryId: null, isInternalTransfer: false },
    select: { id: true, label: true, counterparty: true, amount: true },
  });

  let matched = 0;
  for (const t of pending) {
    const categoryId = matchTransaction(rules, t);
    if (!categoryId) continue;
    await prisma.transaction.update({ where: { id: t.id }, data: { categoryId } });
    matched++;
  }
  return matched;
}
