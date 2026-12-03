import Link from "next/link";
import { notFound } from "next/navigation";
import { getOtherAssetDetail } from "@/lib/data/other-assets";
import { currentRemainingCapital } from "@/lib/data/loans";
import { listOwners } from "@/lib/data/accounts";
import { formatDate } from "@/lib/format";
import { Amount } from "@/components/amount";
import { ValeurNette } from "@/components/valeur-nette";
import {
  updateOtherAssetAction,
  setOtherAssetActiveAction,
  deleteOtherAssetAction,
  submitOtherAssetValuationAction,
} from "../actions";
import { EnTete } from "@/components/mise-en-page";

export default async function AutreActifDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [asset, owners] = await Promise.all([getOtherAssetDetail(id), listOwners()]);
  if (!asset) notFound();

  const boundUpdate = updateOtherAssetAction.bind(null, asset.id);
  const boundValuation = submitOtherAssetValuationAction.bind(null, asset.id);
  const hasHistory = asset.valuations.length > 0;

  return (
    <div className="max-w-lg space-y-8">
      <EnTete
        etiquette={asset.isActive ? "Autre actif" : "Autre actif · archivé"}
        titre={asset.label}
        description={asset.description ?? "Aucune description"}
      />

      <div className="apparition rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="text-xs text-muted-foreground">Valeur actuelle</div>
        <div className="text-2xl font-semibold tabular-nums">
          <Amount value={asset.currentValue.toString()} />
        </div>
        <div className="text-xs text-muted-foreground">
          {asset.lastValuedAt ? `au ${formatDate(asset.lastValuedAt)}` : "jamais valorisé"}
        </div>
        {asset.acquisitionValue && (
          <div className="mt-2 text-xs text-muted-foreground">
            Acquis {asset.acquisitionDate ? `le ${formatDate(asset.acquisitionDate)}` : ""} pour{" "}
            <Amount value={asset.acquisitionValue.toString()} />
          </div>
        )}
        <ValeurNette
          valeur={Number(asset.currentValue)}
          restesDus={asset.loans.map((loan) => currentRemainingCapital(loan))}
        />
        <form action={boundValuation} className="mt-3 flex items-center gap-2">
          <input
            name="value"
            type="text"
            inputMode="decimal"
            required
            placeholder="Nouvelle valeur (€)"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="submit"
            className="shrink-0 rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            Valoriser
          </button>
        </form>
      </div>

      {asset.loans.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Crédits liés</h2>
          <div className="apparition divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
            {asset.loans.map((loan) => (
              <Link
                key={loan.id}
                href={`/credits/${loan.id}`}
                className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-muted"
              >
                <span>{loan.label}</span>
                <span className="text-muted-foreground">
                  <Amount value={currentRemainingCapital(loan)} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <form action={boundUpdate} className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground">Modifier</h2>
        <div className="space-y-1">
          <label className="text-sm font-medium">Libellé</label>
          <input
            name="label"
            defaultValue={asset.label}
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Description</label>
          <input
            name="description"
            defaultValue={asset.description ?? ""}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Détenteur</label>
          <select
            name="ownerId"
            defaultValue={asset.ownerId}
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
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Date d&apos;acquisition</label>
            <input
              name="acquisitionDate"
              type="date"
              defaultValue={asset.acquisitionDate ? asset.acquisitionDate.toISOString().slice(0, 10) : ""}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Valeur d&apos;acquisition (€)</label>
            <input
              name="acquisitionValue"
              type="text"
              inputMode="decimal"
              defaultValue={asset.acquisitionValue?.toString() ?? ""}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Enregistrer
        </button>
      </form>

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Historique des valorisations</h2>
        {!hasHistory ? (
          <p className="text-sm text-muted-foreground">Aucune valorisation enregistrée.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-border">
              {asset.valuations.map((v) => (
                <tr key={v.id}>
                  <td className="py-1.5 text-muted-foreground">{formatDate(v.valuationDate)}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    <Amount value={v.value.toString()} />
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
            await setOtherAssetActiveAction(asset.id, !asset.isActive);
          }}
        >
          <button
            type="submit"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            {asset.isActive ? "Archiver" : "Réactiver"}
          </button>
        </form>

        {!hasHistory && (
          <form
            action={async () => {
              "use server";
              await deleteOtherAssetAction(asset.id);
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
