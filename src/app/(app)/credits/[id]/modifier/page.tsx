import { notFound } from "next/navigation";
import { getLoanDetail, listLoanEvents } from "@/lib/data/loans";
import { listOwners } from "@/lib/data/accounts";
import { listProperties } from "@/lib/data/properties";
import { LOAN_TYPE_LABELS, RATE_TYPE_LABELS } from "@/lib/loan-labels";
import { updateLoanParametersAction, updateLoanMetadataAction } from "../../actions";
import { LoanFields } from "../../loan-fields";

function monthsInPhase(startDate: Date, endDate: Date): number {
  return (
    (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
    (endDate.getUTCMonth() - startDate.getUTCMonth()) +
    1
  );
}

export default async function ModifierCreditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [loan, events, owners, properties] = await Promise.all([
    getLoanDetail(id),
    listLoanEvents(id),
    listOwners(),
    listProperties(),
  ]);
  if (!loan) notFound();

  const locked = events.length > 0;
  const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

  const defaults: Record<string, string | undefined> = {
    ownerId: loan.ownerId,
    label: loan.label,
    loanType: loan.loanType,
    rateType: loan.rateType,
    amortizationType: loan.amortizationType,
    initialAmount: loan.initialAmount.toString(),
    durationMonths: String(loan.durationMonths),
    interestRate: loan.interestRate.toString(),
    insuranceRate: loan.insuranceRate.toString(),
    insuranceBase: loan.insuranceBase,
    startDate: toDateInput(loan.startDate),
    firstPaymentDate: toDateInput(loan.firstPaymentDate),
    propertyId: loan.propertyId ?? "",
  };

  const deferralPhase = loan.phases.find((p) => p.phaseType === "DIFFERE_TOTAL" || p.phaseType === "DIFFERE_PARTIEL");
  if (deferralPhase) {
    defaults.differeType = deferralPhase.phaseType;
    defaults.differeMonths = String(monthsInPhase(deferralPhase.startDate, deferralPhase.endDate));
  }
  const palierPhases = loan.phases.filter((p) => p.phaseType === "PALIER");
  palierPhases.forEach((p, idx) => {
    defaults[`palier${idx + 1}Months`] = String(monthsInPhase(p.startDate, p.endDate));
    defaults[`palier${idx + 1}Payment`] = p.paymentAmount?.toString();
  });

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Modifier {loan.label}</h1>

      {locked && (
        <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 text-sm text-orange-700 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-400">
          Ce prêt a déjà {events.length} événement{events.length > 1 ? "s" : ""} enregistré{events.length > 1 ? "s" : ""}
          (pause, modulation...). Les paramètres financiers (capital, taux, durée, dates, phases) sont verrouillés pour
          ne pas invalider l&apos;historique — utilise un événement (recalage, révision de taux...) pour les corriger.
          Seuls les champs descriptifs restent modifiables ci-dessous.
        </div>
      )}

      {locked ? (
        <form
          action={async (formData: FormData) => {
            "use server";
            await updateLoanMetadataAction(loan.id, formData);
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <label className="text-sm font-medium">Détenteur</label>
            <select
              name="ownerId"
              required
              defaultValue={loan.ownerId}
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
            <label className="text-sm font-medium">Libellé</label>
            <input
              name="label"
              required
              defaultValue={loan.label}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Type de crédit</label>
              <select
                name="loanType"
                required
                defaultValue={loan.loanType}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {Object.entries(LOAN_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Type de taux</label>
              <select
                name="rateType"
                required
                defaultValue={loan.rateType}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {Object.entries(RATE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {properties.length > 0 && (
            <div className="space-y-1">
              <label className="text-sm font-medium">
                Bien immobilier financé <span className="text-muted-foreground">(optionnel)</span>
              </label>
              <select
                name="propertyId"
                defaultValue={loan.propertyId ?? ""}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Aucun</option>
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Enregistrer
          </button>
        </form>
      ) : (
        <form
          action={async (formData: FormData) => {
            "use server";
            await updateLoanParametersAction(loan.id, formData);
          }}
          className="space-y-4"
        >
          <LoanFields owners={owners} properties={properties} defaults={defaults} />
          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Enregistrer (régénère l&apos;échéancier)
          </button>
        </form>
      )}
    </div>
  );
}
