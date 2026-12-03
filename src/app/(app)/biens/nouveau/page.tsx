import { listOwners } from "@/lib/data/accounts";
import { createPropertyAction } from "../actions";
import { EstimaFields } from "@/components/estima-fields";
import { EnTete } from "@/components/mise-en-page";

export default async function NouveauBienPage() {
  const owners = await listOwners();

  return (
    <div className="max-w-lg space-y-6">
      <EnTete etiquette="Immobilier" titre="Nouveau bien immobilier" />
      <form action={createPropertyAction} className="space-y-4">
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
            placeholder="Appartement Lyon 6e"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">
            Adresse <span className="text-muted-foreground">(optionnel)</span>
          </label>
          <input
            name="address"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Date d&apos;acquisition</label>
            <input
              name="acquisitionDate"
              type="date"
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Valeur d&apos;acquisition (€)</label>
            <input
              name="acquisitionValue"
              type="text"
              inputMode="decimal"
              placeholder="250000"
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">
            Valeur actuelle <span className="text-muted-foreground">(optionnel, sinon reprend la valeur d&apos;acquisition)</span>
          </label>
          <input
            name="initialValue"
            type="text"
            inputMode="decimal"
            placeholder="270000"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Caractéristiques optionnelles — nécessaires pour la valorisation automatique via Estima
            (adresse + type + surface + pièces requis).
          </p>
          <EstimaFields />
        </div>

        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Créer le bien
        </button>
      </form>
    </div>
  );
}
