import { LOAN_EVENT_TYPE_LABELS, PAUSE_MODE_LABELS } from "@/lib/loan-labels";

export function EventFormFields({ defaults }: { defaults?: Record<string, string | undefined> }) {
  const d = defaults ?? {};
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm">Type d&apos;événement</label>
          <select
            name="eventType"
            required
            defaultValue={d.eventType}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {Object.entries(LOAN_EVENT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm">Date d&apos;effet</label>
          <input
            name="effectiveDate"
            type="date"
            required
            defaultValue={d.effectiveDate}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      <fieldset className="space-y-3 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
        <legend className="px-1 text-sm font-medium">Pause</legend>
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-sm">Fin de pause</label>
            <input
              name="endDate"
              type="date"
              defaultValue={d.endDate}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm">Mode</label>
            <select
              name="pauseMode"
              defaultValue={d.pauseMode}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {Object.entries(PAUSE_MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-sm">Impact (pause ou remb. anticipé)</label>
            <select
              name="impact"
              defaultValue={d.impact}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="ALLONGE_DUREE">Garder la mensualité (durée modifiée)</option>
              <option value="AUGMENTE_ECHEANCES">Garder la durée (mensualité modifiée)</option>
            </select>
          </div>
        </div>
      </fieldset>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-sm">Nouvelle mensualité (modulation, €)</label>
          <input
            name="newPaymentAmount"
            type="text"
            inputMode="decimal"
            defaultValue={d.newPaymentAmount}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Montant (remb. anticipé, €)</label>
          <input
            name="amount"
            type="text"
            inputMode="decimal"
            defaultValue={d.amount}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Nouveau taux (révision, %)</label>
          <input
            name="newRate"
            type="text"
            inputMode="decimal"
            defaultValue={d.newRate}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm">CRD réel constaté (recalage, €)</label>
        <input
          name="realRemainingCapital"
          type="text"
          inputMode="decimal"
          defaultValue={d.realRemainingCapital}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
    </>
  );
}
