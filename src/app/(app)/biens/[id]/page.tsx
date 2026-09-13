import Link from "next/link";
import { notFound } from "next/navigation";
import { getPropertyDetail } from "@/lib/data/properties";
import { listOwners } from "@/lib/data/accounts";
import { formatEUR, formatDate } from "@/lib/format";
import { updatePropertyAction, setPropertyActiveAction, deletePropertyAction } from "../actions";

export default async function BienDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [property, owners] = await Promise.all([getPropertyDetail(id), listOwners()]);
  if (!property) notFound();

  const boundUpdate = updatePropertyAction.bind(null, property.id);
  const hasHistory = property.valuations.length > 0;
  const hasLoans = property.loans.length > 0;

  return (
    <div className="max-w-lg space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{property.label}</h1>
        <p className="text-sm text-neutral-500">
          {property.address ?? "Adresse non renseignée"}
          {!property.isActive && " · archivé"}
        </p>
      </div>

      <div className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
        <div className="text-xs text-neutral-500">Valeur actuelle</div>
        <div className="font-mono text-2xl tabular-nums">{formatEUR(property.currentValue.toString())}</div>
        <div className="text-xs text-neutral-500">
          {property.lastValuedAt ? `au ${formatDate(property.lastValuedAt)}` : "jamais valorisé"}
        </div>
        {property.acquisitionValue && (
          <div className="mt-2 text-xs text-neutral-500">
            Acquis {property.acquisitionDate ? `le ${formatDate(property.acquisitionDate)}` : ""} pour{" "}
            {formatEUR(property.acquisitionValue.toString())}
          </div>
        )}
      </div>

      {hasLoans && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Crédits liés</h2>
          <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
            {property.loans.map((loan) => (
              <Link
                key={loan.id}
                href={`/credits/${loan.id}`}
                className="flex items-center justify-between px-3 py-2 hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <span>{loan.label}</span>
                <span className="text-neutral-500">{formatEUR(loan.remainingCapital.toString())}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <form action={boundUpdate} className="space-y-4">
        <h2 className="text-sm font-medium text-neutral-500">Modifier</h2>
        <div className="space-y-1">
          <label className="text-sm font-medium">Libellé</label>
          <input
            name="label"
            defaultValue={property.label}
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Adresse</label>
          <input
            name="address"
            defaultValue={property.address ?? ""}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Détenteur</label>
          <select
            name="ownerId"
            defaultValue={property.ownerId}
            required
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          >
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Date d&apos;acquisition</label>
            <input
              name="acquisitionDate"
              type="date"
              defaultValue={property.acquisitionDate ? property.acquisitionDate.toISOString().slice(0, 10) : ""}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Valeur d&apos;acquisition (€)</label>
            <input
              name="acquisitionValue"
              type="text"
              inputMode="decimal"
              defaultValue={property.acquisitionValue?.toString() ?? ""}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
        </div>
        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          Enregistrer
        </button>
      </form>

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-neutral-500">Historique des valorisations</h2>
        {!hasHistory ? (
          <p className="text-sm text-neutral-400">Aucune valorisation enregistrée.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {property.valuations.map((v) => (
                <tr key={v.id}>
                  <td className="py-1.5 text-neutral-500">{formatDate(v.valuationDate)}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums">{formatEUR(v.value.toString())}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
        <form
          action={async () => {
            "use server";
            await setPropertyActiveAction(property.id, !property.isActive);
          }}
        >
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            {property.isActive ? "Archiver" : "Réactiver"}
          </button>
        </form>

        {!hasHistory && !hasLoans && (
          <form
            action={async () => {
              "use server";
              await deletePropertyAction(property.id);
            }}
          >
            <button
              type="submit"
              className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
            >
              Supprimer
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
