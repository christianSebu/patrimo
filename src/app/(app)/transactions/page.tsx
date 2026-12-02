import {
  listTransactions,
  listAccountsWithApiSync,
  listCategoriesFlat,
  listGroupesACategoriser,
  type TransactionFilters,
} from "@/lib/data/transactions";
import { formatDate } from "@/lib/format";
import { Amount } from "@/components/amount";
import { syncTransactionsAction, categorizeTransactionAction, recategorizeAction, mettreDeCoteAction } from "./actions";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { reconnectAccountAction } from "../comptes/actions";

const GROUPES_CATEGORIES = [
  ["REVENU", "Revenus"],
  ["DEPENSE", "Dépenses"],
  ["EPARGNE", "Épargne"],
  ["TRANSFERT", "Transferts"],
] as const;

// Catégories regroupées par type dans les listes déroulantes (plus lisible que 22 entrées à plat).
function OptionsCategories({ categories }: { categories: { id: string; name: string; type: string }[] }) {
  return GROUPES_CATEGORIES.map(([type, libelle]) => (
    <optgroup key={type} label={libelle}>
      {categories
        .filter((c) => c.type === type)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </optgroup>
  ));
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    accountId?: string;
    categoryId?: string;
    uncategorized?: string;
    syncError?: string;
    recategorized?: string;
  }>;
}) {
  const sp = await searchParams;
  const filters: TransactionFilters = {
    accountId: sp.accountId || undefined,
    categoryId: sp.categoryId || undefined,
    uncategorizedOnly: sp.uncategorized === "1",
  };

  const [transactions, apiAccounts, categories, groupes] = await Promise.all([
    listTransactions(filters),
    listAccountsWithApiSync(),
    listCategoriesFlat(),
    listGroupesACategoriser(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Récupérées automatiquement pour les comptes bancaires connectés (DSP2) — catégorisées par règles, les
          virements entre tes propres comptes sont détectés et exclus des revenus/dépenses.
        </p>
      </div>

      {sp.syncError && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Échec de la synchronisation : {sp.syncError}
        </p>
      )}

      {sp.recategorized !== undefined && (
        <p className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-muted-foreground shadow-[var(--shadow-card)]">
          {sp.recategorized === "0"
            ? "Aucune transaction en attente ne correspond aux règles actuelles."
            : `${sp.recategorized} transaction${Number(sp.recategorized) > 1 ? "s" : ""} catégorisée${Number(sp.recategorized) > 1 ? "s" : ""} automatiquement.`}
        </p>
      )}

      <form action={recategorizeAction}>
        <BoutonEnvoi
          className="rounded-lg border border-input px-3 py-1.5 text-xs transition-colors hover:bg-muted"
          title="Réapplique les règles actuelles (par défaut + tiennes) aux transactions non catégorisées déjà en base"
        >
          ↻ Recatégoriser les transactions en attente
        </BoutonEnvoi>
      </form>

      {groupes.length > 0 && (
        <details open className="rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            À catégoriser par commerçant · {groupes.length} groupe{groupes.length > 1 ? "s" : ""}
            <span className="ml-2 font-normal text-muted-foreground">
              une catégorie choisie ici crée une règle et s&apos;applique à tout le groupe, et aux mois suivants
            </span>
          </summary>
          <div className="divide-y divide-border border-t border-border">
            {groupes.map((g) => (
              <div key={g.cle} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{g.cle}</div>
                  <div className="truncate text-xs text-muted-foreground" title={g.exempleLibelle}>
                    {g.nombre} transactions · ex. {g.exempleLibelle}
                  </div>
                </div>
                <div className={`shrink-0 text-sm font-medium tabular-nums ${g.total >= 0 ? "text-positif" : "text-negatif"}`}>
                  <Amount value={g.total} />
                </div>
                <form action={categorizeTransactionAction.bind(null, g.exempleId)} className="flex shrink-0 items-center gap-1.5">
                  <input type="hidden" name="createRule" value="on" />
                  <select
                    name="categoryId"
                    defaultValue=""
                    className="rounded-lg border border-input bg-transparent px-2 py-1 text-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="" disabled>
                      Choisir…
                    </option>
                    <OptionsCategories categories={categories} />
                  </select>
                  <BoutonEnvoi className="rounded-lg border border-input px-2 py-1 text-xs transition-colors hover:bg-muted">
                    OK
                  </BoutonEnvoi>
                </form>
              </div>
            ))}
          </div>
        </details>
      )}

      {apiAccounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {apiAccounts.map((account) => (
            <div key={account.id} className="flex items-center gap-1 rounded-lg border border-input">
              <form
                action={async () => {
                  "use server";
                  await syncTransactionsAction(account.id);
                }}
              >
                <BoutonEnvoi
                  className="rounded-l-lg px-3 py-1.5 text-xs transition-colors hover:bg-muted"
                >
                  Synchroniser {account.label}
                </BoutonEnvoi>
              </form>
              <form
                action={async () => {
                  "use server";
                  await reconnectAccountAction(account.id);
                }}
              >
                <BoutonEnvoi
                  title="Relance le consentement chez la banque — répare un compte connecté avant l'ajout de la resynchro, ou renouvelle un consentement expirant"
                  className="rounded-r-lg border-l border-input px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  ↻ Reconnecter
                </BoutonEnvoi>
              </form>
            </div>
          ))}
        </div>
      )}

      <form method="GET" className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Compte</label>
          <select
            name="accountId"
            defaultValue={sp.accountId ?? ""}
            className="rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Tous</option>
            {apiAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Catégorie</label>
          <select
            name="categoryId"
            defaultValue={sp.categoryId ?? ""}
            className="rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Toutes</option>
            <OptionsCategories categories={categories} />
          </select>
        </div>
        <label className="flex items-center gap-1.5 pb-1.5 text-sm">
          <input type="checkbox" name="uncategorized" value="1" defaultChecked={sp.uncategorized === "1"} />
          Non catégorisées uniquement
        </label>
        <BoutonEnvoi
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Filtrer
        </BoutonEnvoi>
      </form>

      {transactions.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune transaction pour ces filtres.</p>
      ) : (
        <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          {transactions.map((t) => {
            const boundCategorize = categorizeTransactionAction.bind(null, t.id);
            const amount = Number(t.amount);
            return (
              <div key={t.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${t.miseDeCote ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{t.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(t.bookingDate)} · {t.account.label}
                    {t.counterparty && ` · ${t.counterparty}`}
                    {t.isInternalTransfer && " · virement interne"}
                    {t.enAttente && " · en attente"}
                    {t.miseDeCote && " · mise de côté, hors analyses"}
                  </div>
                </div>
                <div
                  className={`shrink-0 text-sm font-medium tabular-nums ${amount >= 0 ? "text-positif" : "text-negatif"}`}
                >
                  {amount >= 0 ? "+" : ""}
                  <Amount value={amount} />
                </div>
                <form action={boundCategorize} className="flex shrink-0 items-center gap-1.5">
                  <select
                    name="categoryId"
                    defaultValue={t.categoryId ?? ""}
                    className="rounded-lg border border-input bg-transparent px-2 py-1 text-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="" disabled>
                      Non catégorisé
                    </option>
                    <OptionsCategories categories={categories} />
                  </select>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground" title="Créer une règle à partir de ce libellé">
                    <input type="checkbox" name="createRule" defaultChecked />
                    règle
                  </label>
                  <BoutonEnvoi
                    className="rounded-lg border border-input px-2 py-1 text-xs transition-colors hover:bg-muted"
                  >
                    OK
                  </BoutonEnvoi>
                </form>
                <form action={mettreDeCoteAction.bind(null, t.id, !t.miseDeCote)} className="shrink-0">
                  <BoutonEnvoi
                    title={
                      t.miseDeCote
                        ? "Compter à nouveau cette transaction dans le budget et les analyses"
                        : "Ne plus compter cette transaction dans le budget, la santé financière, les récurrents et la projection"
                    }
                    className="rounded-lg border border-input px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {t.miseDeCote ? "Réintégrer" : "Mettre de côté"}
                  </BoutonEnvoi>
                </form>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
