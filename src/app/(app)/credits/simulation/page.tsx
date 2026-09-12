import { compareAmortissableVsInFine } from "@/lib/loans/simulation";
import { formatEUR } from "@/lib/format";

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
      <div>
        <h1 className="text-2xl font-semibold">Comparateur amortissable / in fine</h1>
        <p className="text-sm text-neutral-500">
          Utile pour un arbitrage avant souscription (ex. investissement en SCI) — spec §6.9.
        </p>
      </div>

      <form method="GET" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="space-y-1">
          <label className="text-sm">Capital (€)</label>
          <input
            name="initialAmount"
            type="text"
            inputMode="decimal"
            required
            defaultValue={sp.initialAmount}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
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
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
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
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm">Assurance (%)</label>
          <input
            name="insuranceRate"
            type="text"
            inputMode="decimal"
            defaultValue={sp.insuranceRate ?? "0"}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
        </div>
        <button
          type="submit"
          className="col-span-2 rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 sm:col-span-4"
        >
          Comparer
        </button>
      </form>

      {comparison && (
        <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-xs text-neutral-500 dark:bg-neutral-900">
              <tr>
                <th className="px-3 py-2 text-left"></th>
                <th className="px-3 py-2 text-right">Amortissable</th>
                <th className="px-3 py-2 text-right">In fine</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              <tr>
                <td className="px-3 py-2 text-neutral-500">Mensualité (hors ass.)</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {formatEUR(comparison.amortissable.monthlyPayment)}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatEUR(comparison.inFine.monthlyPayment)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-neutral-500">Total intérêts</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {formatEUR(comparison.amortissable.totalInterest)}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatEUR(comparison.inFine.totalInterest)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-neutral-500">Total assurance</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  {formatEUR(comparison.amortissable.totalInsurance)}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatEUR(comparison.inFine.totalInsurance)}</td>
              </tr>
              <tr className="font-medium">
                <td className="px-3 py-2">Coût total</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatEUR(comparison.amortissable.totalCost)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{formatEUR(comparison.inFine.totalCost)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
