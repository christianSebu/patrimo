import Link from "next/link";
import {
  getNetWorthSnapshot,
  getNetWorthVariation,
  getFinancialHealthIndicators,
  getPerformancePlacements,
  getNetWorthHistory,
  type OwnerFilter,
} from "@/lib/data/dashboard";
import { prisma } from "@/lib/db";
import { listConnectionsNeedingAttention } from "@/lib/data/connections";
import { FISCAL_ENVELOPE_LABELS } from "@/lib/account-labels";
import { formatDate, freshnessOf } from "@/lib/format";
import { Amount } from "@/components/amount";
import { NetWorthChart } from "@/components/net-worth-chart";
import { AssetClassDonut } from "@/components/asset-class-donut";
import { reconnectAccountAction } from "../comptes/actions";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

function VariationBadge({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      {value === null ? (
        <div className="text-sm text-muted-foreground">pas assez d&apos;historique</div>
      ) : (
        <div className={`text-sm tabular-nums ${value >= 0 ? "text-positif" : "text-negatif"}`}>
          {value >= 0 ? "+" : ""}
          <Amount value={value} />
        </div>
      )}
    </div>
  );
}

export default async function Home({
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

  const [
    snapshot,
    variation,
    personnelSnapshot,
    proSnapshot,
    staleAccounts,
    health,
    connectionsNeedingAttention,
    history,
    placements,
  ] = await Promise.all([
    getNetWorthSnapshot(filter),
    getNetWorthVariation(filter),
    getNetWorthSnapshot("PERSONNEL"),
    getNetWorthSnapshot("PROFESSIONNEL"),
    prisma.account.findMany({
      where: { feedMode: "MANUAL", isActive: true },
      select: { id: true, label: true, lastValuedAt: true },
    }),
    getFinancialHealthIndicators(filter),
    listConnectionsNeedingAttention(),
    getNetWorthHistory(filter),
    getPerformancePlacements(filter),
  ]);

  const staleWarnings = staleAccounts.filter((a) => freshnessOf(a.lastValuedAt) !== "vert");
  const byInstitutionSorted = [...snapshot.byInstitution].sort((a, b) => b.value - a.value);
  const maxInstitutionValue = Math.max(...byInstitutionSorted.map((r) => r.value), 1);
  const byFiscalEnvelopeSorted = [...snapshot.byFiscalEnvelope]
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const maxFiscalEnvelopeValue = Math.max(...byFiscalEnvelopeSorted.map((r) => r.value), 1);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tableau de bord</h1>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/tableau-de-bord?vue=${f.value}`}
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

      <div className="rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="text-xs text-muted-foreground">Patrimoine net</div>
        <div className="text-4xl font-semibold tabular-nums">
          <Amount value={snapshot.netWorth} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <VariationBadge label="1 mois" value={variation.variation1M} />
          <VariationBadge label="3 mois" value={variation.variation3M} />
          <VariationBadge label="1 an" value={variation.variation1Y} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {history.length >= 2 ? (
          <NetWorthChart data={history} />
        ) : (
          <p className="text-xs text-muted-foreground">
            Courbe d&apos;évolution : encore trop peu d&apos;historique (au moins 2 mois nécessaires).
          </p>
        )}
        <AssetClassDonut data={snapshot.byAssetClass} />
      </div>

      {staleWarnings.length > 0 && (
        <div className="rounded-lg border border-alerte/40 bg-alerte/10 p-3 text-sm">
          <div className="font-medium text-alerte">Valorisations à mettre à jour</div>
          <ul className="mt-1 space-y-0.5 text-alerte">
            {staleWarnings.map((a) => (
              <li key={a.id}>
                {a.label} — {a.lastValuedAt ? `dernière valorisation ${formatDate(a.lastValuedAt)}` : "jamais valorisé"}
              </li>
            ))}
          </ul>
          <Link href="/valorisation" className="mt-1 inline-block underline">
            Aller à la valorisation
          </Link>
        </div>
      )}

      {connectionsNeedingAttention.length > 0 && (
        <div className="rounded-lg border border-negatif/40 bg-negatif/10 p-3 text-sm">
          <div className="font-medium text-negatif">Consentements bancaires à renouveler</div>
          <ul className="mt-1 space-y-1.5 text-negatif">
            {connectionsNeedingAttention.map((c) => {
              const daysLeft = Math.ceil((c.consentExpiresAt.getTime() - Date.now()) / 86_400_000);
              const accountId = c.accounts[0]?.id;
              return (
                <li key={c.id} className="flex items-center justify-between gap-3">
                  <span>
                    {c.institution.name} —{" "}
                    {c.status === "EXPIRED" ? "expiré, synchro suspendue" : `expire dans ${daysLeft} jour(s)`}
                  </span>
                  {accountId && (
                    <form
                      action={async () => {
                        "use server";
                        await reconnectAccountAction(accountId);
                      }}
                    >
                      <button type="submit" className="shrink-0 rounded-lg border border-current px-2 py-1 text-xs">
                        ↻ Reconnecter
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Personnel</div>
          <div className="text-xl tabular-nums">
            <Amount value={personnelSnapshot.netWorth} />
          </div>
        </div>
        <div className="rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Professionnel (EURL + SCI)</div>
          <div className="text-xl tabular-nums">
            <Amount value={proSnapshot.netWorth} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Patrimoine brut</div>
          <div className="text-xl font-semibold tabular-nums">
            <Amount value={snapshot.grossWorth} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
            Liquide <Amount value={snapshot.liquidVsLocked.liquid} /> · Immobilisé{" "}
            <Amount value={snapshot.liquidVsLocked.locked} />
          </div>
        </div>
        <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Passif (crédits)</div>
          <div className="text-xl font-semibold tabular-nums">
            <Amount value={snapshot.liabilities} />
          </div>
        </div>
        <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Part enveloppe avantagée</div>
          <div className="text-xl font-semibold tabular-nums">{snapshot.taxAdvantagedShare}%</div>
        </div>
        <div
          className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]"
          title="Plus/moins-value latente des positions dont le prix de revient (PRU) est renseigné sur la fiche du compte"
        >
          <div className="text-xs text-muted-foreground">Placements · +/- latente</div>
          {placements.investi > 0 ? (
            <div className={`text-xl font-semibold tabular-nums ${placements.plusValue < 0 ? "text-negatif" : "text-positif"}`}>
              {placements.plusValue >= 0 ? "+" : ""}
              <Amount value={placements.plusValue} />
              {placements.pourcent !== null && (
                <span className="ml-1 text-sm font-normal">
                  ({placements.pourcent >= 0 ? "+" : ""}
                  {placements.pourcent} %)
                </span>
              )}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">PRU à renseigner sur les comptes</div>
          )}
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
            Dividendes {placements.annee} <Amount value={placements.dividendesAnnee} />
            {placements.lignesSansPru > 0 && ` · ${placements.lignesSansPru} ligne${placements.lignesSansPru > 1 ? "s" : ""} sans PRU`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Par établissement</h2>
          {byInstitutionSorted.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune donnée</p>
          ) : (
            <div className="space-y-3">
              {byInstitutionSorted.map((row) => (
                <div key={row.institutionName}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{row.institutionName}</span>
                    <span className="shrink-0 tabular-nums">
                      <Amount value={row.value} />
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max((row.value / maxInstitutionValue) * 100, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Par enveloppe fiscale</h2>
          {byFiscalEnvelopeSorted.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune donnée</p>
          ) : (
            <div className="space-y-3">
              {byFiscalEnvelopeSorted.map((row) => (
                <div key={row.envelope}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{FISCAL_ENVELOPE_LABELS[row.envelope]}</span>
                    <span className="shrink-0 tabular-nums">
                      <Amount value={row.value} />
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max((row.value / maxFiscalEnvelopeValue) * 100, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Santé financière</h2>
        <p className="text-xs text-muted-foreground">
          Calculée sur le même périmètre que le{" "}
          <Link href="/budget" className="underline">
            budget
          </Link>{" "}
          : les comptes inclus au budget, et les crédits et livrets de leurs détenteurs.
        </p>
        {health.nonCategorisees > 0 && (
          <Link href="/transactions?uncategorized=1" className="block text-xs text-alerte hover:underline">
            {health.nonCategorisees} transaction{health.nonCategorisees > 1 ? "s" : ""} non catégorisée
            {health.nonCategorisees > 1 ? "s" : ""} sur les 3 derniers mois {health.nonCategorisees > 1 ? "sont" : "est"} ignorée
            {health.nonCategorisees > 1 ? "s" : ""} — ces indicateurs sont sous-estimés.
          </Link>
        )}

        {health.debtRatio === null && health.safetyCushionMonths === null && health.netSavingsThisMonth === null ? (
          <p className="text-sm text-muted-foreground">
            Pas encore assez de transactions catégorisées — synchronise et catégorise depuis{" "}
            <Link href="/transactions" className="underline">
              /transactions
            </Link>
            .
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Taux d&apos;endettement</div>
              <div className="text-xs leading-snug text-muted-foreground">Mensualités des crédits ÷ revenus moyens des 3 derniers mois</div>
              <div className="text-xl font-semibold tabular-nums">
                {health.debtRatio === null ? (
                  <span className="text-sm text-muted-foreground">pas assez d&apos;historique</span>
                ) : (
                  `${health.debtRatio}%`
                )}
              </div>
            </div>
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Matelas de sécurité</div>
              <div className="text-xs leading-snug text-muted-foreground">Comptes courants et livrets ÷ dépenses moyennes des 3 derniers mois</div>
              <div className="text-xl font-semibold tabular-nums">
                {health.safetyCushionMonths === null ? (
                  <span className="text-sm text-muted-foreground">pas assez d&apos;historique</span>
                ) : (
                  `${health.safetyCushionMonths} mois`
                )}
              </div>
            </div>
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Excédent du mois</div>
              <div className="text-xs leading-snug text-muted-foreground">Revenus − dépenses du mois en cours, remboursements déduits</div>
              <div
                className={`text-xl font-semibold tabular-nums ${
                  health.netSavingsThisMonth !== null && health.netSavingsThisMonth < 0
                    ? "text-negatif"
                    : "text-positif"
                }`}
              >
                {health.netSavingsThisMonth === null ? (
                  <span className="text-sm text-muted-foreground">pas assez d&apos;historique</span>
                ) : (
                  <Amount value={health.netSavingsThisMonth} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
