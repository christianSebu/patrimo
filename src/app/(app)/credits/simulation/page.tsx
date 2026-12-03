import { compareAmortissableVsInFine } from "@/lib/loans/simulation";
import { Amount } from "@/components/amount";
import { EnTete } from "@/components/mise-en-page";

type SearchParams = Record<string, string | undefined>;

export default async function ComparateurPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const initialAmount = Number(sp.initialAmount);
  const interestRate = Number(sp.interestRate);
  const insuranceRate = Number(sp.insuranceRate ?? "0");
  const durationMonths = Number(sp.durationMonths);

  const canCompute =
    Number.isFinite(initialAmount) && Number.isFinite(interestRate) && Number.isFinite(durationMonths) && durationMonths > 0;

  const comparison = canCompute
    ? compareAmortissableVsInFine({
        initialAmount,
        interestRate,
        insuranceRate,
        durationMonths: Math.round(durationMonths),
        firstPaymentDate: new Date(),
      })
    : null;

  return (
    <div className="max-w-2xl space-y-6">
      <EnTete
        etiquette="Simulation"
        titre="Comparateur amortissable / in fine"
        description="Pour choisir le type de prêt avant de souscrire, par exemple pour un investissement en SCI."
      />

      <form method="GET" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="space-y-1">
          <label className="text-sm">Capital (€)</label>
          <input
            name="initialAmount"
            type="text"
            inputMode="decimal"
            required
            defaultValue={sp.initialAmount}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Durée (mois)</label>
          <input
            name="durationMonths"
            type="number"
            min={1}
            required
            defaultValue={sp.durationMonths}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Taux (%)</label>
          <input
            name="interestRate"
            type="text"
            inputMode="decimal"
            required
            defaultValue={sp.interestRate}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Assurance (%)</label>
          <input
            name="insuranceRate"
            type="text"
            inputMode="decimal"
            defaultValue={sp.insuranceRate ?? "0"}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <button
          type="submit"
          className="col-span-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 sm:col-span-4"
        >
          Comparer
        </button>
      </form>

      {comparison && (
        <div className="apparition overflow-x-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left"></th>
                <th className="px-3 py-2 text-right">Amortissable</th>
                <th className="px-3 py-2 text-right">In fine</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="px-3 py-2 text-muted-foreground">Mensualité (hors ass.)</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.amortissable.monthlyPayment} />
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.inFine.monthlyPayment} />
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-muted-foreground">Total intérêts</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.amortissable.totalInterest} />
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.inFine.totalInterest} />
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-muted-foreground">Total assurance</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.amortissable.totalInsurance} />
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.inFine.totalInsurance} />
                </td>
              </tr>
              <tr className="font-medium">
                <td className="px-3 py-2">Coût total</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.amortissable.totalCost} />
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  <Amount value={comparison.inFine.totalCost} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
