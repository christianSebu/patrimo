import { listOwners } from "@/lib/data/accounts";
import { listCachedInstitutions } from "@/lib/data/connections";
import { startConnectionAction } from "./actions";

export default async function ConnecterBanquePage() {
  const [owners, institutionsResult] = await Promise.all([
    listOwners(),
    listCachedInstitutions("FR").then(
      (institutions) => ({ ok: true as const, institutions }),
      (error: Error) => ({ ok: false as const, error: error.message })
    ),
  ]);

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Connecter une banque</h1>
        <p className="text-sm text-muted-foreground">
          Synchronisation automatique des soldes via Enable Banking (DSP2) — comptes de paiement uniquement (§1 de la
          spec). PEA, assurance-vie, PER restent en saisie manuelle.
        </p>
      </div>

      {!institutionsResult.ok ? (
        <div className="rounded-card border border-destructive/30 bg-card p-4 text-sm text-destructive shadow-[var(--shadow-card)]">
          Impossible de contacter Enable Banking : {institutionsResult.error}
          <p className="mt-2 text-muted-foreground">
            Vérifie que <code>ENABLE_BANKING_APP_ID</code> / <code>ENABLE_BANKING_PRIVATE_KEY_B64</code> sont bien
            renseignés dans <code>.env</code>.
          </p>
        </div>
      ) : institutionsResult.institutions.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune institution disponible pour le moment.</p>
      ) : (
        <form action={startConnectionAction} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Détenteur des comptes</label>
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
            <label className="text-sm font-medium">Banque</label>
            <select
              name="institutionId"
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {institutionsResult.institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Continuer vers la banque
          </button>
        </form>
      )}
    </div>
  );
}
