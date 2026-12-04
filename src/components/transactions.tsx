import { formatDate } from "@/lib/format";
import { Amount } from "@/components/amount";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { categorizeTransactionAction, mettreDeCoteAction } from "@/components/transactions-actions";

type Categorie = { id: string; name: string; type: string };

const GROUPES_CATEGORIES = [
  ["REVENU", "Revenus"],
  ["DEPENSE", "Dépenses"],
  ["EPARGNE", "Épargne"],
  ["TRANSFERT", "Transferts"],
] as const;

const CHAMP =
  "rounded-lg border border-input bg-transparent px-2 py-1 text-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

// Catégories regroupées par type dans les listes déroulantes (plus lisible que 22 entrées à plat).
export function OptionsCategories({ categories }: { categories: Categorie[] }) {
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

// Une catégorie choisie pour un groupe crée une règle : tout le groupe, et les mois suivants.
export function GroupesACategoriser({
  groupes,
  categories,
}: {
  groupes: { cle: string; exempleId: string; exempleLibelle: string; nombre: number; total: number }[];
  categories: Categorie[];
}) {
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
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
            <select name="categoryId" defaultValue="" className={CHAMP}>
              <option value="" disabled>
                Choisir…
              </option>
              <OptionsCategories categories={categories} />
            </select>
            <BoutonEnvoi className="rounded-lg border border-input px-2 py-1 text-xs transition-colors hover:bg-muted">OK</BoutonEnvoi>
          </form>
        </div>
      ))}
    </div>
  );
}

type LigneTransaction = {
  id: string;
  label: string;
  amount: { toString(): string };
  bookingDate: Date;
  counterparty: string | null;
  categoryId: string | null;
  isInternalTransfer: boolean;
  enAttente: boolean;
  miseDeCote: boolean;
  account?: { label: string };
};

// `account` fourni = liste multi-comptes (budget) : le compte s'affiche sur chaque ligne.
export function ListeTransactions({ transactions, categories }: { transactions: LigneTransaction[]; categories: Categorie[] }) {
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
      {transactions.map((t) => {
        const amount = Number(t.amount);
        return (
          <div key={t.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${t.miseDeCote ? "opacity-60" : ""}`}>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{t.label}</div>
              <div className="text-xs text-muted-foreground">
                {formatDate(t.bookingDate)}
                {t.account && ` · ${t.account.label}`}
                {t.counterparty && ` · ${t.counterparty}`}
                {t.isInternalTransfer && " · virement interne"}
                {t.enAttente && " · en attente"}
                {t.miseDeCote && " · mise de côté, hors analyses"}
              </div>
            </div>
            <div className={`shrink-0 text-sm font-medium tabular-nums ${amount >= 0 ? "text-positif" : "text-negatif"}`}>
              {amount >= 0 ? "+" : ""}
              <Amount value={amount} />
            </div>
            <form action={categorizeTransactionAction.bind(null, t.id)} className="flex shrink-0 items-center gap-1.5">
              <select name="categoryId" defaultValue={t.categoryId ?? ""} className={CHAMP}>
                <option value="" disabled>
                  Non catégorisé
                </option>
                <OptionsCategories categories={categories} />
              </select>
              <label className="flex items-center gap-1 text-xs text-muted-foreground" title="Créer une règle à partir de ce libellé">
                <input type="checkbox" name="createRule" defaultChecked />
                règle
              </label>
              <BoutonEnvoi className="rounded-lg border border-input px-2 py-1 text-xs transition-colors hover:bg-muted">OK</BoutonEnvoi>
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
  );
}
