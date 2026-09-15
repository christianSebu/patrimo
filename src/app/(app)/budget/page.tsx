import Link from "next/link";
import { getBudgetOverview } from "@/lib/data/budget";
import type { OwnerFilter } from "@/lib/data/dashboard";
import { Amount } from "@/components/amount";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const sp = await searchParams;
  const filter: OwnerFilter = (["PERSONNEL", "PROFESSIONNEL", "CONSOLIDE"] as OwnerFilter[]).includes(
    sp.vue as OwnerFilter
  )
    ? (sp.vue as OwnerFilter)
    : "CONSOLIDE";

  const overview = await getBudgetOverview(filter);
  const maxCategoryValue = Math.max(...overview.byCategory.map((c) => c.value), 1);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/budget?vue=${f.value}`}
              className={`rounded px-2.5 py-1 transition-colors ${
                filter === f.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Calculé uniquement sur les comptes de la vie courante — {overview.includedAccounts.length} compte
        {overview.includedAccounts.length > 1 ? "s" : ""} pris en compte, {overview.excludedAccounts.length} exclu
        {overview.excludedAccounts.length > 1 ? "s" : ""}.
      </p>

      {!overview.hasCategorizedTransactions ? (
        <p className="text-sm text-muted-foreground">
          Pas encore de transaction catégorisée ce mois-ci sur un compte de la vie courante — synchronise et
          catégorise depuis{" "}
          <Link href="/transactions" className="underline">
            /transactions
          </Link>
          .
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Revenus du mois</div>
              <div className="tabular-nums text-green-600">
                <Amount value={overview.revenueThisMonth} />
              </div>
            </div>
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Dépenses du mois</div>
              <div className="tabular-nums">
                <Amount value={overview.expenseThisMonth} />
              </div>
            </div>
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Épargne nette</div>
              <div className={`tabular-nums ${overview.netSavingsThisMonth < 0 ? "text-red-600" : "text-green-600"}`}>
                <Amount value={overview.netSavingsThisMonth} />
              </div>
            </div>
          </div>

          {overview.byCategory.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-medium text-muted-foreground">Dépenses par catégorie</h2>
              <div className="space-y-3">
                {overview.byCategory.map((row) => (
                  <div key={row.categoryName}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-muted-foreground">{row.categoryName}</span>
                      <span className="shrink-0 tabular-nums">
                        <Amount value={row.value} />
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max((row.value / maxCategoryValue) * 100, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Comptes pris en compte</h2>
          {overview.includedAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun.</p>
          ) : (
            <div className="divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
              {overview.includedAccounts.map((a) => (
                <Link
                  key={a.id}
                  href={`/comptes/${a.id}`}
                  className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-muted"
                >
                  <span>{a.label}</span>
                  <span className="text-muted-foreground">{a.institutionName}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Comptes exclus</h2>
          {overview.excludedAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun.</p>
          ) : (
            <div className="divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
              {overview.excludedAccounts.map((a) => (
                <Link
                  key={a.id}
                  href={`/comptes/${a.id}`}
                  className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-muted"
                >
                  <span>{a.label}</span>
                  <span className="text-muted-foreground">{a.institutionName}</span>
                </Link>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Modifiable depuis la fiche de chaque compte (&laquo;&nbsp;Compte de la vie courante&nbsp;&raquo;).
          </p>
        </div>
      </div>
    </div>
  );
}
