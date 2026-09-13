import Link from "next/link";
import { listPropertiesByOwner } from "@/lib/data/properties";
import { formatEUR, formatDate, freshnessOf } from "@/lib/format";

const FRESHNESS_DOT: Record<string, string> = {
  vert: "bg-green-500",
  orange: "bg-orange-500",
  rouge: "bg-red-500",
};

export default async function BiensPage() {
  const owners = await listPropertiesByOwner();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Biens immobiliers</h1>
        <Link
          href="/biens/nouveau"
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          + Nouveau bien
        </Link>
      </div>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">
            {owner.name}
            {owner.legalName ? ` — ${owner.legalName}` : ""}
          </h2>
          {owner.properties.length === 0 ? (
            <p className="text-sm text-neutral-400">Aucun bien.</p>
          ) : (
            <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {owner.properties.map((property) => (
                <Link
                  key={property.id}
                  href={`/biens/${property.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${FRESHNESS_DOT[freshnessOf(property.lastValuedAt)]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div>
                      <div className="text-sm font-medium">{property.label}</div>
                      <div className="text-xs text-neutral-500">
                        {property.address ?? "—"}
                        {property.loans.length > 0 && ` · ${property.loans.length} crédit(s) lié(s)`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm tabular-nums">{formatEUR(property.currentValue.toString())}</div>
                    <div className="text-xs text-neutral-500">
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
