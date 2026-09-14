import { notFound } from "next/navigation";
import { getAccountDetail, listOwners, listApiSyncAccounts } from "@/lib/data/accounts";
import { ACCOUNT_TYPE_LABELS, FISCAL_ENVELOPE_LABELS } from "@/lib/account-labels";
import { formatDate } from "@/lib/format";
import { Amount } from "@/components/amount";
import {
  updateAccountAction,
  setAccountActiveAction,
  deleteAccountAction,
  mergeAccountAction,
  refreshCryptoBalanceAction,
  reconnectAccountAction,
} from "../actions";

export default async function CompteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ walletError?: string }>;
}) {
  const { id } = await params;
  const { walletError } = await searchParams;
  const [account, owners] = await Promise.all([getAccountDetail(id), listOwners()]);

  if (!account) notFound();

  const boundUpdate = updateAccountAction.bind(null, account.id);
  const boundMerge = mergeAccountAction.bind(null, account.id);
  const hasHistory = account.balanceSnapshots.length > 0;
  const isCrypto = account.accountType === "CRYPTO";

  // Fusion possible uniquement vers un compte saisi manuellement (hors
  // wallets crypto, jamais concernés par une connexion bancaire) — les
  // doublons à absorber sont les comptes créés automatiquement par une
  // connexion bancaire (§5.4).
  const mergeCandidates =
    account.feedMode === "MANUAL" && !isCrypto
      ? (await listApiSyncAccounts()).filter((a) => a.id !== account.id)
      : [];

  return (
    <div className="max-w-lg space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{account.label}</h1>
        <p className="text-sm text-muted-foreground">
          {account.institution.name} · {ACCOUNT_TYPE_LABELS[account.accountType]}
          {!account.isActive && " · archivé"}
        </p>
      </div>

      <div className="rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="text-xs text-muted-foreground">Valeur actuelle</div>
        <div className="text-2xl font-semibold tabular-nums">
          <Amount value={account.currentBalance.toString()} />
        </div>
        <div className="text-xs text-muted-foreground">
          {account.lastValuedAt ? `au ${formatDate(account.lastValuedAt)}` : "jamais valorisé"}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form action={boundUpdate} className="flex items-center gap-2">
          <input type="hidden" name="ownerId" value={account.ownerId} />
          <input type="hidden" name="fiscalEnvelope" value={account.fiscalEnvelope} />
          <input
            name="label"
            defaultValue={account.label}
            required
            className="rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="submit"
            className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Renommer
          </button>
        </form>

        {account.feedMode === "API_SYNC" && !isCrypto && (
          <form
            action={async () => {
              "use server";
              await reconnectAccountAction(account.id);
            }}
          >
            <button
              type="submit"
              className="rounded-lg border border-input px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              ↻ Reconnecter cette banque
            </button>
          </form>
        )}
      </div>

      {isCrypto && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">
                {account.cryptoChain} · adresse
              </div>
              <div className="truncate font-mono text-xs">{account.cryptoAddress}</div>
            </div>
            <form
              action={async () => {
                "use server";
                await refreshCryptoBalanceAction(account.id);
              }}
            >
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              >
                Rafraîchir
              </button>
            </form>
          </div>
          {walletError && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Échec du rafraîchissement : {walletError}
            </p>
          )}
        </div>
      )}

      <form action={boundUpdate} className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground">Modifier</h2>
        <div className="space-y-1">
          <label className="text-sm font-medium">Libellé</label>
          <input
            name="label"
            defaultValue={account.label}
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Détenteur</label>
            <select
              name="ownerId"
              defaultValue={account.ownerId}
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Enveloppe fiscale</label>
            <select
              name="fiscalEnvelope"
              defaultValue={account.fiscalEnvelope}
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {Object.entries(FISCAL_ENVELOPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!isCrypto && (
          <div className="space-y-1">
            <label className="text-sm font-medium">IBAN</label>
            <input
              name="iban"
              placeholder={account.hasIban ? "IBAN déjà enregistré — laisser vide pour ne pas changer" : "FR76 XXXX XXXX XXXX XXXX XXXX XXX"}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <p className="text-xs text-muted-foreground">
              Permet de rattacher automatiquement ce compte si tu le connectes plus tard via une banque, au lieu
              d&apos;en créer un doublon.
            </p>
          </div>
        )}
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Enregistrer
        </button>
      </form>

      {mergeCandidates.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h2 className="text-sm font-medium text-muted-foreground">Lier un compte connecté</h2>
          <p className="text-xs text-muted-foreground">
            Un compte créé par une connexion bancaire fait doublon avec celui-ci ? Sélectionne-le pour le fusionner
            ici : ce compte devient synchronisé automatiquement, garde son historique, et le doublon est supprimé.
          </p>
          <form action={boundMerge} className="flex items-center gap-2">
            <select
              name="apiAccountId"
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Choisir un compte connecté…</option>
              {mergeCandidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.label} — {candidate.institution.name} ({candidate.owner.name})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-input px-3 py-2 text-sm transition-colors hover:bg-muted"
            >
              Fusionner
            </button>
          </form>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Historique des valorisations</h2>
        {!hasHistory ? (
          <p className="text-sm text-muted-foreground">Aucune valorisation enregistrée.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-border">
              {account.balanceSnapshots.map((snapshot) => (
                <tr key={snapshot.id}>
                  <td className="py-1.5 text-muted-foreground">{formatDate(snapshot.valuationDate)}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    <Amount value={snapshot.balance.toString()} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-border pt-4">
        <form
          action={async () => {
            "use server";
            await setAccountActiveAction(account.id, !account.isActive);
          }}
        >
          <button
            type="submit"
            className="rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            {account.isActive ? "Archiver" : "Réactiver"}
          </button>
        </form>

        {(!hasHistory || isCrypto) && (
          <form
            action={async () => {
              "use server";
              await deleteAccountAction(account.id);
            }}
          >
            <button
              type="submit"
              className="rounded-lg border border-destructive/30 px-3 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
            >
              Supprimer
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
