import { listManualAccountsForValuation } from "@/lib/data/valuations";
import { listPropertiesForValuation } from "@/lib/data/properties";
import { formatDate, freshnessOf } from "@/lib/format";
import { Amount } from "@/components/amount";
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
        <p className="text-sm text-muted-foreground capitalize">{monthLabel}</p>
      </div>

      {accounts.length === 0 && properties.length === 0 ? (
        <p className="text-sm text-muted-foreground">Rien à valoriser pour l&apos;instant.</p>
      ) : (
        <form action={submitValorisationAction} className="space-y-6">
          {accounts.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">Comptes</h2>
              <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
                {accounts.map((account) => (
                  <div key={account.id} className="flex items-center gap-4 px-4 py-3">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(account.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{account.label}</div>
                      <div className="text-xs text-muted-foreground">
                        <Amount value={account.currentBalance.toString()} />
                        {" · "}
                        {account.lastValuedAt ? formatDate(account.lastValuedAt) : "jamais valorisé"}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      name={`value-${account.id}`}
                      placeholder="Nouvelle valeur"
                      className="w-40 rounded-lg border border-input bg-transparent px-3 py-1.5 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {properties.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">Biens immobiliers</h2>
              <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
                {properties.map((property) => (
                  <div key={property.id} className="flex items-center gap-4 px-4 py-3">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(property.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{property.label}</div>
                      <div className="text-xs text-muted-foreground">
                        <Amount value={property.currentValue.toString()} />
                        {" · "}
                        {property.lastValuedAt ? formatDate(property.lastValuedAt) : "jamais valorisé"}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      name={`propvalue-${property.id}`}
                      placeholder="Nouvelle valeur"
                      className="w-40 rounded-lg border border-input bg-transparent px-3 py-1.5 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Tout valider
          </button>
        </form>
      )}
    </div>
  );
}
