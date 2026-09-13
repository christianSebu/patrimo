import { listManualAccountsForValuation } from "@/lib/data/valuations";
import { listPropertiesForValuation } from "@/lib/data/properties";
import { formatEUR, formatDate, freshnessOf } from "@/lib/format";
import { submitValorisationAction } from "./actions";

const FRESHNESS_DOT: Record<string, string> = {
  vert: "bg-green-500",
  orange: "bg-orange-500",
  rouge: "bg-red-500",
};

export default async function ValorisationPage() {
  const [accounts, properties] = await Promise.all([
    listManualAccountsForValuation(),
    listPropertiesForValuation(),
  ]);
  const now = new Date();
  const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(now);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Valorisation manuelle</h1>
        <p className="text-sm text-neutral-500 capitalize">{monthLabel}</p>
      </div>

      {accounts.length === 0 && properties.length === 0 ? (
        <p className="text-sm text-neutral-400">Rien à valoriser pour l&apos;instant.</p>
      ) : (
        <form action={submitValorisationAction} className="space-y-6">
          {accounts.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-neutral-500">Comptes</h2>
              <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {accounts.map((account) => (
                  <div key={account.id} className="flex items-center gap-4 px-4 py-3">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(account.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{account.label}</div>
                      <div className="text-xs text-neutral-500">
                        {formatEUR(account.currentBalance.toString())}
                        {" · "}
                        {account.lastValuedAt ? formatDate(account.lastValuedAt) : "jamais valorisé"}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      name={`value-${account.id}`}
                      placeholder="Nouvelle valeur"
                      className="w-40 rounded-md border border-neutral-300 px-3 py-1.5 text-right text-sm tabular-nums dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {properties.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-neutral-500">Biens immobiliers</h2>
              <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {properties.map((property) => (
                  <div key={property.id} className="flex items-center gap-4 px-4 py-3">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(property.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{property.label}</div>
                      <div className="text-xs text-neutral-500">
                        {formatEUR(property.currentValue.toString())}
                        {" · "}
                        {property.lastValuedAt ? formatDate(property.lastValuedAt) : "jamais valorisé"}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      name={`propvalue-${property.id}`}
                      placeholder="Nouvelle valeur"
                      className="w-40 rounded-md border border-neutral-300 px-3 py-1.5 text-right text-sm tabular-nums dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            Tout valider
          </button>
        </form>
      )}
    </div>
  );
}
