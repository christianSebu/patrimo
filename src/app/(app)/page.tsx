import Link from "next/link";
import { getNetWorthSnapshot, getNetWorthVariation, type OwnerFilter } from "@/lib/data/dashboard";
import { prisma } from "@/lib/db";
import { ASSET_BUCKET_LABELS, FISCAL_ENVELOPE_LABELS } from "@/lib/account-labels";
import { formatEUR, formatDate, freshnessOf } from "@/lib/format";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

function VariationBadge({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="text-xs text-neutral-500">{label}</div>
      {value === null ? (
        <div className="text-sm text-neutral-400">pas assez d&apos;historique</div>
      ) : (
        <div className={`font-mono text-sm tabular-nums ${value >= 0 ? "text-green-600" : "text-red-600"}`}>
          {value >= 0 ? "+" : ""}
          {formatEUR(value)}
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

  const [snapshot, variation, personnelSnapshot, proSnapshot, staleAccounts] = await Promise.all([
    getNetWorthSnapshot(filter),
    getNetWorthVariation(filter),
    getNetWorthSnapshot("PERSONNEL"),
    getNetWorthSnapshot("PROFESSIONNEL"),
    prisma.account.findMany({
      where: { feedMode: "MANUAL", isActive: true },
      select: { id: true, label: true, lastValuedAt: true },
    }),
  ]);

  const staleWarnings = staleAccounts.filter((a) => freshnessOf(a.lastValuedAt) !== "vert");

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tableau de bord</h1>
        <div className="flex gap-1 rounded-md border border-neutral-200 p-1 text-sm dark:border-neutral-800">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/?vue=${f.value}`}
              className={`rounded px-2.5 py-1 ${
                filter === f.value
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "hover:bg-neutral-100 dark:hover:bg-neutral-900"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-md border border-neutral-200 p-5 dark:border-neutral-800">
        <div className="text-xs text-neutral-500">Patrimoine net</div>
        <div className="font-mono text-3xl tabular-nums">{formatEUR(snapshot.netWorth)}</div>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <VariationBadge label="1 mois" value={variation.variation1M} />
          <VariationBadge label="3 mois" value={variation.variation3M} />
          <VariationBadge label="1 an" value={variation.variation1Y} />
        </div>
      </div>

      {staleWarnings.length > 0 && (
        <div className="rounded-md border border-orange-300 bg-orange-50 p-3 text-sm dark:border-orange-900 dark:bg-orange-950">
          <div className="font-medium text-orange-700 dark:text-orange-400">Valorisations à mettre à jour</div>
          <ul className="mt-1 space-y-0.5 text-orange-700 dark:text-orange-400">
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

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Personnel</div>
          <div className="font-mono text-xl tabular-nums">{formatEUR(personnelSnapshot.netWorth)}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Professionnel (EURL + SCI)</div>
          <div className="font-mono text-xl tabular-nums">{formatEUR(proSnapshot.netWorth)}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Patrimoine brut</div>
          <div className="font-mono tabular-nums">{formatEUR(snapshot.grossWorth)}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Passif (crédits)</div>
          <div className="font-mono tabular-nums">{formatEUR(snapshot.liabilities)}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Liquide / immobilisé</div>
          <div className="font-mono tabular-nums">
            {formatEUR(snapshot.liquidVsLocked.liquid)} / {formatEUR(snapshot.liquidVsLocked.locked)}
          </div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Part enveloppe avantagée</div>
          <div className="font-mono tabular-nums">{snapshot.taxAdvantagedShare}%</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Par classe d&apos;actifs</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {snapshot.byAssetClass.map((row) => (
                <tr key={row.bucket}>
                  <td className="py-1 text-neutral-600 dark:text-neutral-400">{ASSET_BUCKET_LABELS[row.bucket]}</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatEUR(row.value)}</td>
                </tr>
              ))}
              {snapshot.byAssetClass.length === 0 && (
                <tr>
                  <td className="py-1 text-neutral-400">Aucune donnée</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Par enveloppe fiscale</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {snapshot.byFiscalEnvelope.map((row) => (
                <tr key={row.envelope}>
                  <td className="py-1 text-neutral-600 dark:text-neutral-400">{FISCAL_ENVELOPE_LABELS[row.envelope]}</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatEUR(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Par détenteur</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {snapshot.byOwner.map((row) => (
                <tr key={row.ownerId}>
                  <td className="py-1 text-neutral-600 dark:text-neutral-400">{row.ownerName}</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatEUR(row.netWorth)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Par établissement</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {snapshot.byInstitution.map((row) => (
                <tr key={row.institutionName}>
                  <td className="py-1 text-neutral-600 dark:text-neutral-400">{row.institutionName}</td>
                  <td className="py-1 text-right font-mono tabular-nums">{formatEUR(row.value)}</td>
                </tr>
              ))}
              {snapshot.byInstitution.length === 0 && (
                <tr>
                  <td className="py-1 text-neutral-400">Aucune donnée</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-neutral-400">
        Courbe d&apos;évolution et graphiques de répartition : lot L10. Taux d&apos;endettement, matelas de sécurité et
        épargne nette du mois : nécessitent les transactions (lot L9), pas encore disponibles.
      </p>
    </div>
  );
}
