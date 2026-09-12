import { listOwners } from "@/lib/data/accounts";
import {
  LOAN_TYPE_LABELS,
  AMORTIZATION_TYPE_LABELS,
  RATE_TYPE_LABELS,
  INSURANCE_BASE_LABELS,
} from "@/lib/loan-labels";
import { SUPPORTED_AMORTIZATION_TYPES } from "@/lib/loans/schedule";
import { createLoanAction } from "../actions";

export default async function NouveauCreditPage() {
  const owners = await listOwners();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Nouveau crédit</h1>
      <form action={createLoanAction} className="space-y-4">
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
            placeholder="Prêt immobilier résidence principale"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Type de crédit</label>
            <select
              name="loanType"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              {Object.entries(LOAN_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Type d&apos;amortissement</label>
            <select
              name="amortizationType"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              {SUPPORTED_AMORTIZATION_TYPES.map((value) => (
                <option key={value} value={value}>
                  {AMORTIZATION_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Capital emprunté (€)</label>
            <input
              name="initialAmount"
              type="text"
              inputMode="decimal"
              required
              placeholder="200000"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Durée (mois)</label>
            <input
              name="durationMonths"
              type="number"
              min={1}
              required
              placeholder="240"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Taux nominal annuel (%)</label>
            <input
              name="interestRate"
              type="text"
              inputMode="decimal"
              required
              placeholder="3.45"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Type de taux</label>
            <select
              name="rateType"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              {Object.entries(RATE_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Taux d&apos;assurance annuel (%)</label>
            <input
              name="insuranceRate"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Base d&apos;assurance</label>
            <select
              name="insuranceBase"
              required
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            >
              {Object.entries(INSURANCE_BASE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Date de déblocage</label>
            <input
              name="startDate"
              type="date"
              required
              defaultValue={today}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Date de 1ère échéance</label>
            <input
              name="firstPaymentDate"
              type="date"
              required
              defaultValue={today}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>
        </div>

        <fieldset className="space-y-3 rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <legend className="px-1 text-sm font-medium">
            Différé initial <span className="text-neutral-400">(uniquement pour amortissable)</span>
          </legend>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm">Type</label>
              <select
                name="differeType"
                defaultValue="AUCUN"
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              >
                <option value="AUCUN">Aucun</option>
                <option value="DIFFERE_PARTIEL">Différé partiel (intérêts + assurance payés)</option>
                <option value="DIFFERE_TOTAL">Différé total (rien payé, intérêts capitalisés)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm">Durée du différé (mois)</label>
              <input
                name="differeMonths"
                type="number"
                min={1}
                placeholder="12"
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <legend className="px-1 text-sm font-medium">
            Paliers <span className="text-neutral-400">(uniquement pour type &quot;Paliers&quot;, la somme des durées doit égaler la durée totale)</span>
          </legend>
          {[1, 2, 3].map((index) => (
            <div key={index} className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm">Palier {index} — durée (mois)</label>
                <input
                  name={`palier${index}Months`}
                  type="number"
                  min={1}
                  className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm">Palier {index} — mensualité (€, hors assurance)</label>
                <input
                  name={`palier${index}Payment`}
                  type="text"
                  inputMode="decimal"
                  className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
                />
              </div>
            </div>
          ))}
        </fieldset>

        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          Créer le crédit
        </button>
      </form>
    </div>
  );
}
