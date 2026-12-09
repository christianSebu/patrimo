import { libelleDetenteur } from "@/lib/societes";
import Link from "next/link";
import { listPropertiesByOwner } from "@/lib/data/properties";
import { formatDate, freshnessOf, FRESHNESS_DOT } from "@/lib/format";
import { Amount } from "@/components/amount";
import { EnTete } from "@/components/mise-en-page";

export default async function BiensPage() {
  const owners = await listPropertiesByOwner();

  return (
    <div className="space-y-8">
      <EnTete etiquette="Immobilier" titre="Biens immobiliers">
        <Link
          href="/biens/nouveau"
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          + Nouveau bien
        </Link>
      </EnTete>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">
            {libelleDetenteur(owner)}
          </h2>
          {owner.properties.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun bien.</p>
          ) : (
            <div className="apparition divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
              {owner.properties.map((property) => (
                <Link
                  key={property.id}
                  href={`/biens/${property.id}`}
                  className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(property.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div>
                      <div className="text-sm font-medium">{property.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {property.address ?? "—"}
                        {property.loans.length > 0 && ` · ${property.loans.length} crédit(s) lié(s)`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm tabular-nums">
                      <Amount value={property.currentValue.toString()} />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {property.lastValuedAt ? formatDate(property.lastValuedAt) : "jamais valorisé"}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
