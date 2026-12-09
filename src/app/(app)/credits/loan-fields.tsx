import { libelleDetenteur } from "@/lib/societes";
import type { OwnerType } from "@/generated/prisma/enums";
import {
  LOAN_TYPE_LABELS,
  AMORTIZATION_TYPE_LABELS,
  RATE_TYPE_LABELS,
  INSURANCE_BASE_LABELS,
} from "@/lib/loan-labels";
import { SUPPORTED_AMORTIZATION_TYPES } from "@/lib/loans/schedule";

type Owner = { id: string; name: string; type: OwnerType };
type Actif = { id: string; label: string };

// Un crédit finance un seul actif, bien immobilier ou autre actif (voiture…) :
// un seul champ, dont la valeur est lue par lireActifFinance.
export function ChampActifFinance({
  biens,
  autres,
  defaultValue,
}: {
  biens: Actif[];
  autres: Actif[];
  defaultValue?: string;
}) {
  if (biens.length === 0 && autres.length === 0) return null;
  return (
    <div className="space-y-1">
      <label htmlFor="actifFinance" className="text-sm font-medium">
        Actif financé <span className="text-muted-foreground">(optionnel)</span>
      </label>
      <select
        id="actifFinance"
        name="actifFinance"
        defaultValue={defaultValue ?? ""}
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      >
        <option value="">Aucun</option>
        {biens.length > 0 && (
          <optgroup label="Biens immobiliers">
            {biens.map((bien) => (
              <option key={bien.id} value={`bien:${bien.id}`}>
                {bien.label}
              </option>
            ))}
          </optgroup>
        )}
        {autres.length > 0 && (
          <optgroup label="Autres actifs">
            {autres.map((autre) => (
              <option key={autre.id} value={`autre:${autre.id}`}>
                {autre.label}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  );
}

export function LoanFields({
  owners,
  properties,
  otherAssets,
  defaults,
}: {
  owners: Owner[];
  properties: Actif[];
  otherAssets: Actif[];
  defaults?: Record<string, string | undefined>;
}) {
  const d = defaults ?? {};

  return (
    <>
      <div className="space-y-1">
        <label className="text-sm font-medium">Détenteur</label>
        <select
          name="ownerId"
          required
          defaultValue={d.ownerId}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {libelleDetenteur(owner)}
            </option>
          ))}
        </select>
      </div>

      <ChampActifFinance biens={properties} autres={otherAssets} defaultValue={d.actifFinance} />

      <div className="space-y-1">
        <label className="text-sm font-medium">Libellé</label>
        <input
          name="label"
          required
          defaultValue={d.label}
          placeholder="Prêt immobilier résidence principale"
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Type de crédit</label>
          <select
            name="loanType"
            required
            defaultValue={d.loanType}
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
          <label className="text-sm font-medium">Type d&apos;amortissement</label>
          <select
            name="amortizationType"
            required
            defaultValue={d.amortizationType}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
            defaultValue={d.initialAmount}
            placeholder="200000"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Durée (mois)</label>
          <input
            name="durationMonths"
            type="number"
            min={1}
            required
            defaultValue={d.durationMonths}
            placeholder="240"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
            defaultValue={d.interestRate}
            placeholder="3.45"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Type de taux</label>
          <select
            name="rateType"
            required
            defaultValue={d.rateType}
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

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Taux d&apos;assurance annuel (%)</label>
          <input
            name="insuranceRate"
            type="text"
            inputMode="decimal"
            defaultValue={d.insuranceRate ?? "0"}
            required
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Base d&apos;assurance</label>
          <select
            name="insuranceBase"
            required
            defaultValue={d.insuranceBase}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
            defaultValue={d.startDate}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Date de 1ère échéance</label>
          <input
            name="firstPaymentDate"
            type="date"
            required
            defaultValue={d.firstPaymentDate}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      <fieldset className="space-y-3 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
        <legend className="px-1 text-sm font-medium">
          Différé initial <span className="text-muted-foreground">(uniquement pour amortissable)</span>
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-sm">Type</label>
            <select
              name="differeType"
              defaultValue={d.differeType ?? "AUCUN"}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
              defaultValue={d.differeMonths}
              placeholder="12"
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
        <legend className="px-1 text-sm font-medium">
          Paliers{" "}
          <span className="text-muted-foreground">
            (uniquement pour type &quot;Paliers&quot;, la somme des durées doit égaler la durée totale)
          </span>
        </legend>
        {[1, 2, 3].map((index) => (
          <div key={index} className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm">Palier {index} — durée (mois)</label>
              <input
                name={`palier${index}Months`}
                type="number"
                min={1}
                defaultValue={d[`palier${index}Months`]}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm">Palier {index} — mensualité (€, hors assurance)</label>
              <input
                name={`palier${index}Payment`}
                type="text"
                inputMode="decimal"
                defaultValue={d[`palier${index}Payment`]}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        ))}
      </fieldset>
    </>
  );
}
