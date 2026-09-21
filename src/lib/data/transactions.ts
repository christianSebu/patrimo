import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { getAccountTransactions } from "@/lib/enablebanking/client";
import type { EbTransaction } from "@/lib/enablebanking/client";

// §7.4 — ordre d'application : règles USER (priorité utilisateur haute)
// avant les règles DEFAULT livrées avec l'app, priority desc au sein d'une
// même source. Premier motif qui matche gagne.
async function loadRulesOrdered() {
  const rules = await prisma.categorizationRule.findMany({ orderBy: { priority: "desc" } });
  const user = rules.filter((r) => r.source === "USER");
  const def = rules.filter((r) => r.source === "DEFAULT");
  return [...user, ...def];
}

// Teste le motif contre le libellé ET le tiers : certaines transactions ont
// un libellé générique côté banque ("CB ***1234") mais un tiers exploitable.
function matchTransaction(
  rules: { pattern: string; categoryId: string }[],
  transaction: { label: string; counterparty?: string | null }
): string | null {
  for (const rule of rules) {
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

function mapEbTransaction(accountId: string, t: EbTransaction) {
  const dateStr = t.booking_date ?? t.transaction_date;
  const date = dateStr ? new Date(dateStr) : new Date();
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
  };
}

// §L7/L9 — récupère les transactions Enable Banking d'un compte API_SYNC,
// les insère (déduplication par externalId) puis les catégorise via les
// règles. Suit la pagination continuation_key, plafonnée par sécurité.
//
// date_from explicite à 1 an en arrière sur chaque sync (pas seulement le
// premier) : sans lui, Enable Banking applique sa propre fenêtre par défaut
// (constaté à 6 mois environ) — la déduplication par externalId (ou par
// date+montant+libellé en repli) rend ce ré-appel plus large sans risque de
// doublon, juste un peu plus de pages à parcourir.
const HISTORY_DEPTH_DAYS = 365;

export async function syncTransactionsForAccount(accountId: string) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
  if (account.feedMode !== "API_SYNC" || !account.externalAccountId) {
    throw new Error("Ce compte n'est pas synchronisé via une connexion bancaire.");
  }

  const dateFrom = new Date(Date.now() - HISTORY_DEPTH_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const all: EbTransaction[] = [];
  let continuationKey: string | undefined;
  for (let page = 0; page < 20; page++) {
    const { transactions, continuation_key } = await getAccountTransactions(account.externalAccountId, {
      continuationKey,
      dateFrom,
    });
    all.push(...transactions);
    if (!continuation_key) break;
    continuationKey = continuation_key;
  }

  const rules = await loadRulesOrdered();
  let created = 0;
  for (const t of all) {
    const mapped = mapEbTransaction(accountId, t);

    if (mapped.externalId) {
      const existing = await prisma.transaction.findUnique({
        where: { accountId_externalId: { accountId, externalId: mapped.externalId } },
      });
      // Déjà importée : jamais ré-catégorisée automatiquement ici, pour ne
      // pas écraser une correction manuelle faite entre-temps.
      if (existing) continue;
    } else {
      // Certaines banques (constaté sur Crédit Mutuel via Enable Banking) ne
      // fournissent pas de transaction_id — sans ce garde-fou, chaque sync
      // réinsérait ces transactions en double (la fenêtre glissante
      // renvoyée par l'API recouvre les jours déjà synchronisés). Clé de
      // repli imparfaite (deux vraies transactions identiques le même jour
      // seraient à tort déduplifiées), mais bien moins mauvaise que
      // dupliquer systématiquement.
      //
      // `amount` doit être un Prisma.Decimal, jamais un number brut : un
      // number JS dans un filtre sur une colonne Decimal ne matche pas les
      // lignes existantes (constaté en base — chaque sync recréait un
      // doublon faute de correspondance).
      const existing = await prisma.transaction.findFirst({
        where: {
          accountId,
          externalId: null,
          bookingDate: mapped.bookingDate,
          amount: new Prisma.Decimal(mapped.amount.toFixed(2)),
          label: mapped.label,
        },
      });
      if (existing) continue;
    }

    const categoryId = matchTransaction(rules, mapped);
    await prisma.transaction.create({ data: { ...mapped, categoryId: categoryId ?? undefined } });
    created++;
  }

  const transfersMatched = await detectInternalTransfers();
  return { fetched: all.length, created, transfersMatched };
}

// §7.4 point 3 — appariement montant opposé (±0,01€) ±3 jours entre deux
// comptes différents. Mono-utilisateur : tous les comptes de la base sont
// "nous", pas besoin de vérifier la propriété commune. Auto-limité dans le
// temps : une transaction déjà taguée transfert n'est plus jamais réexaminée.
export async function detectInternalTransfers() {
  const transferCategory = await prisma.category.findFirst({ where: { type: "TRANSFERT" } });
  const candidates = await prisma.transaction.findMany({
    where: { isInternalTransfer: false },
    select: { id: true, accountId: true, amount: true, bookingDate: true },
  });

  const used = new Set<string>();
  let matched = 0;
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i];
    if (used.has(a.id)) continue;
    for (let j = i + 1; j < candidates.length; j++) {
      const b = candidates[j];
      if (used.has(b.id) || b.accountId === a.accountId) continue;
      if (Math.abs(Number(a.amount) + Number(b.amount)) > 0.01) continue;
      const daysApart = Math.abs(a.bookingDate.getTime() - b.bookingDate.getTime()) / 86_400_000;
      if (daysApart > 3) continue;

      used.add(a.id);
      used.add(b.id);
      matched++;
      await prisma.transaction.updateMany({
        where: { id: { in: [a.id, b.id] } },
        data: { isInternalTransfer: true, categoryId: transferCategory?.id },
      });
      break;
    }
  }
  return matched;
}

export async function listAccountsWithApiSync() {
  return prisma.account.findMany({ where: { feedMode: "API_SYNC" }, orderBy: { label: "asc" } });
}

export async function listCategoriesFlat() {
  return prisma.category.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] });
}

export type TransactionFilters = {
  accountId?: string;
  categoryId?: string;
  uncategorizedOnly?: boolean;
};

export async function listTransactions(filters: TransactionFilters = {}) {
  return prisma.transaction.findMany({
    where: {
      ...(filters.accountId ? { accountId: filters.accountId } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.uncategorizedOnly ? { categoryId: null, isInternalTransfer: false } : {}),
    },
    include: { account: true, category: true },
    orderBy: { bookingDate: "desc" },
    take: 300,
  });
}

// §7.4 fin — catégorisation manuelle, avec apprentissage optionnel : crée
// une règle USER à partir du libellé exact (échappé pour usage en regex
// littérale), pour que les prochaines transactions identiques se
// catégorisent seules. La règle est aussi appliquée tout de suite aux autres
// transactions non catégorisées déjà en base (sinon elle ne vaudrait que
// pour les prochaines synchros, et le backlog resterait à traiter à la main).
export async function categorizeTransaction(transactionId: string, categoryId: string, createRule: boolean) {
  const transaction = await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } });
  await prisma.transaction.update({
    where: { id: transactionId },
    data: { categoryId, isInternalTransfer: false },
  });

  if (createRule) {
    const pattern = transaction.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
    select: { id: true, label: true, counterparty: true },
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
