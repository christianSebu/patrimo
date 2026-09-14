import { listOwners } from "@/lib/data/accounts";
import { createCryptoAccountAction } from "../../actions";

const CHAINS: { value: string; label: string }[] = [
  { value: "BTC", label: "Bitcoin" },
  { value: "ETH", label: "Ethereum" },
  { value: "SOL", label: "Solana" },
  { value: "XRP", label: "XRP (Ripple)" },
];

export default async function NouveauWalletCryptoPage({
  searchParams,
}: {
  searchParams: Promise<{ formError?: string }>;
}) {
  const [owners, { formError }] = await Promise.all([listOwners(), searchParams]);

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Nouveau wallet crypto</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Wallet self-custody (Ledger, etc.) — adresse publique uniquement, aucune clé privée n&apos;est demandée.
          Le solde est lu sur la blockchain et converti en euros au cours du jour.
        </p>
      </div>
      {formError && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}
      <form action={createCryptoAccountAction} className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Détenteur</label>
          <select
            name="ownerId"
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
                {owner.legalName ? ` — ${owner.legalName}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Libellé</label>
          <input
            name="label"
            required
            placeholder="Bitcoin (Ledger)"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Blockchain</label>
          <select
            name="cryptoChain"
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {CHAINS.map((chain) => (
              <option key={chain.value} value={chain.value}>
                {chain.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Adresse publique</label>
          <input
            name="cryptoAddress"
            required
            placeholder="bc1... ou 0x..."
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm font-mono transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <p className="text-xs text-muted-foreground">
            Visible dans l&apos;app Ledger Live (ou l&apos;app du wallet) — jamais la phrase de récupération ni une clé
            privée.
          </p>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Créer le wallet
        </button>
      </form>
    </div>
  );
}
