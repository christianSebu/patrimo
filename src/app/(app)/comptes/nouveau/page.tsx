import { listOwners } from "@/lib/data/accounts";
import { ACCOUNT_TYPE_LABELS, FISCAL_ENVELOPE_LABELS } from "@/lib/account-labels";
import { createAccountAction } from "../actions";
import { EnTete } from "@/components/mise-en-page";

export default async function NouveauComptePage() {
  const owners = await listOwners();

  return (
    <div className="max-w-lg space-y-6">
      <EnTete etiquette="Compte manuel" titre="Nouveau compte" />
      <form action={createAccountAction} className="space-y-4">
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
          <label className="text-sm font-medium">Banque / courtier / assureur</label>
          <input
            name="institutionName"
            required
            placeholder="Boursobank, Linxea, Yomoni…"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">Libellé</label>
          <input
            name="label"
            required
            placeholder="PEA Boursobank"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Type de compte</label>
            <select
              name="accountType"
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Enveloppe fiscale</label>
            <select
              name="fiscalEnvelope"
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

        <div className="space-y-1">
          <label className="text-sm font-medium">
            Valeur actuelle <span className="text-muted-foreground">(optionnel)</span>
          </label>
          <input
            name="initialBalance"
            type="text"
            inputMode="decimal"
            placeholder="45230"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">
            IBAN <span className="text-muted-foreground">(optionnel)</span>
          </label>
          <input
            name="iban"
            placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <p className="text-xs text-muted-foreground">
            Permet de rattacher automatiquement ce compte si tu le connectes plus tard via une banque, au lieu d&apos;en
            créer un doublon.
          </p>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Créer le compte
        </button>
      </form>
    </div>
  );
}
