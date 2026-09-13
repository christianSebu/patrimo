import { listOwners } from "@/lib/data/accounts";
import { createPropertyAction } from "../actions";

export default async function NouveauBienPage() {
  const owners = await listOwners();

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Nouveau bien immobilier</h1>
      <form action={createPropertyAction} className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Détenteur</label>
          <select
            name="ownerId"
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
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
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">
            Adresse <span className="text-neutral-400">(optionnel)</span>
          </label>
          <input
            name="address"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Date d&apos;acquisition</label>
            <input
              name="acquisitionDate"
              type="date"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Valeur d&apos;acquisition (€)</label>
            <input
              name="acquisitionValue"
              type="text"
              inputMode="decimal"
              placeholder="250000"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium">
            Valeur actuelle <span className="text-neutral-400">(optionnel, sinon reprend la valeur d&apos;acquisition)</span>
          </label>
          <input
            name="initialValue"
            type="text"
            inputMode="decimal"
            placeholder="270000"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>

        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          Créer le bien
        </button>
      </form>
    </div>
  );
}
