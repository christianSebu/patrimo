import Link from "next/link";
import { listAccountsByOwner } from "@/lib/data/accounts";
import { ACCOUNT_TYPE_LABELS } from "@/lib/account-labels";
import { formatEUR, formatDate, freshnessOf } from "@/lib/format";

const FRESHNESS_DOT: Record<string, string> = {
  vert: "bg-green-500",
  orange: "bg-orange-500",
  rouge: "bg-red-500",
};

export default async function ComptesPage() {
  const owners = await listAccountsByOwner();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Comptes</h1>
        <Link
          href="/comptes/nouveau"
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          + Nouveau compte
        </Link>
      </div>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">
            {owner.name}
            {owner.legalName ? ` — ${owner.legalName}` : ""}
          </h2>
          {owner.accounts.length === 0 ? (
            <p className="text-sm text-neutral-400">Aucun compte.</p>
          ) : (
            <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {owner.accounts.map((account) => (
                <Link
                  key={account.id}
                  href={`/comptes/${account.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        FRESHNESS_DOT[freshnessOf(account.lastValuedAt)]
                      }`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div>
                      <div className="text-sm font-medium">{account.label}</div>
                      <div className="text-xs text-neutral-500">
                        {account.institution.name} · {ACCOUNT_TYPE_LABELS[account.accountType]}
                        {!account.isActive && " · archivé"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm tabular-nums">
                      {formatEUR(account.currentBalance.toString())}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {account.lastValuedAt ? formatDate(account.lastValuedAt) : "jamais valorisé"}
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
