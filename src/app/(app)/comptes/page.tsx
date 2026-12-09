import { libelleDetenteur } from "@/lib/societes";
import Link from "next/link";
import { listAccountsByOwner } from "@/lib/data/accounts";
import { ACCOUNT_TYPE_LABELS } from "@/lib/account-labels";
import { formatDate, freshnessOf, FRESHNESS_DOT } from "@/lib/format";
import { Amount } from "@/components/amount";
import { EnTete } from "@/components/mise-en-page";

export default async function ComptesPage() {
  const owners = await listAccountsByOwner();

  return (
    <div className="space-y-8">
      <EnTete etiquette="Comptes et wallets" titre="Comptes">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/comptes/connecter"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            Connecter une banque
          </Link>
          <Link
            href="/comptes/crypto/nouveau"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            + Wallet crypto
          </Link>
          <Link
            href="/comptes/nouveau"
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            + Nouveau compte
          </Link>
        </div>
      </EnTete>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">
            {libelleDetenteur(owner)}
          </h2>
          {owner.accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun compte.</p>
          ) : (
            <div className="apparition divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
              {owner.accounts.map((account) => (
                <Link
                  key={account.id}
                  href={`/comptes/${account.id}`}
                  className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted"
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
                      <div className="text-xs text-muted-foreground">
                        {account.institution.name} · {ACCOUNT_TYPE_LABELS[account.accountType]}
                        {!account.isActive && " · archivé"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm tabular-nums">
                      <Amount value={account.currentBalance.toString()} />
                    </div>
                    <div className="text-xs text-muted-foreground">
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
