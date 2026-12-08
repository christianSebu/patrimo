import Link from "next/link";
import { notFound } from "next/navigation";
import { getPropertyDetail } from "@/lib/data/properties";
import { currentRemainingCapital } from "@/lib/data/loans";
import { listOwners } from "@/lib/data/accounts";
import { formatDate } from "@/lib/format";
import { Amount } from "@/components/amount";
import { ValeurNette } from "@/components/valeur-nette";
import {
  updatePropertyAction,
  setPropertyActiveAction,
  deletePropertyAction,
  estimatePropertyAction,
  valoriserBienAction,
} from "../actions";
import { EstimaFields } from "@/components/estima-fields";
import { estimaConfigure } from "@/lib/estima/client";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { EnTete } from "@/components/mise-en-page";

export default async function BienDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [property, owners] = await Promise.all([getPropertyDetail(id), listOwners()]);
  if (!property) notFound();

  const boundUpdate = updatePropertyAction.bind(null, property.id);
  const hasHistory = property.valuations.length > 0;
  const hasLoans = property.loans.length > 0;
  const canEstimateViaEstima = Boolean(
    property.address && property.estimaPropertyType && property.surface && property.rooms
  );

  return (
    <div className="max-w-lg space-y-8">
      <EnTete
        etiquette={property.isActive ? "Bien immobilier" : "Bien immobilier · archivé"}
        titre={property.label}
        description={property.address ?? "Adresse non renseignée"}
      />

      <div className="apparition rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="text-xs text-muted-foreground">Valeur actuelle</div>
        <div className="text-2xl font-semibold tabular-nums">
          <Amount value={property.currentValue.toString()} />
        </div>
        <div className="text-xs text-muted-foreground">
          {property.lastValuedAt ? `au ${formatDate(property.lastValuedAt)}` : "jamais valorisé"}
        </div>
        {property.acquisitionValue && (
          <div className="mt-2 text-xs text-muted-foreground">
            Acquis {property.acquisitionDate ? `le ${formatDate(property.acquisitionDate)}` : ""} pour{" "}
            <Amount value={property.acquisitionValue.toString()} />
          </div>
        )}
        <ValeurNette
          valeur={Number(property.currentValue)}
          restesDus={property.loans.map((loan) => currentRemainingCapital(loan))}
        />
        <form action={valoriserBienAction.bind(null, property.id)} className="mt-3 flex items-center gap-2">
          <input
            name="value"
            type="text"
            inputMode="decimal"
            required
            aria-label="Nouvelle valeur du bien"
            placeholder="Nouvelle valeur (€)"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <BoutonEnvoi className="shrink-0 rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted">Valoriser</BoutonEnvoi>
        </form>
        {estimaConfigure() && (
          <form
            action={async () => {
              "use server";
              await estimatePropertyAction(property.id);
            }}
            className="mt-3"
          >
            <button
              type="submit"
              disabled={!canEstimateViaEstima}
              className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              Estimer automatiquement
            </button>
            {!canEstimateViaEstima && (
              <p className="mt-1 text-xs text-muted-foreground">
                Renseigne l&apos;adresse, le type de bien, la surface et le nombre de pièces ci-dessous pour
                activer l&apos;estimation automatique.
              </p>
            )}
          </form>
        )}
      </div>

      {hasLoans && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Crédits liés</h2>
          <div className="apparition divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
            {property.loans.map((loan) => (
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
            defaultValue={property.label}
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Adresse</label>
          <input
            name="address"
            defaultValue={property.address ?? ""}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Détenteur</label>
          <select
            name="ownerId"
            defaultValue={property.ownerId}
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
              defaultValue={property.acquisitionDate ? property.acquisitionDate.toISOString().slice(0, 10) : ""}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Valeur d&apos;acquisition (€)</label>
            <input
              name="acquisitionValue"
              type="text"
              inputMode="decimal"
              defaultValue={property.acquisitionValue?.toString() ?? ""}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Caractéristiques optionnelles — nécessaires pour l&apos;estimation automatique.
          </p>
          <EstimaFields
            defaultValues={{
              estimaPropertyType: property.estimaPropertyType,
              surface: property.surface,
              rooms: property.rooms,
              floor: property.floor,
              hasElevator: property.hasElevator,
              hasOutdoor: property.hasOutdoor,
              hasParking: property.hasParking,
              estimaCondition: property.estimaCondition,
              dpeClass: property.dpeClass,
            }}
          />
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
              {property.valuations.map((v) => (
                <tr key={v.id}>
                  <td className="py-1.5 text-muted-foreground">
                    {formatDate(v.valuationDate)}
                    {v.source === "API" && (
                      <span
                        className={
                          v.confidenceScore != null && v.confidenceScore < 0.2
                            ? "ml-2 text-destructive"
                            : "ml-2 text-muted-foreground"
                        }
                      >
                        Estimation auto
                        {v.confidenceScore != null && ` · confiance ${Math.round(v.confidenceScore * 100)}%`}
                        {v.confidenceScore != null && v.confidenceScore < 0.2 && " (peu fiable)"}
                      </span>
                    )}
                  </td>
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
            await setPropertyActiveAction(property.id, !property.isActive);
          }}
        >
          <button
            type="submit"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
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
