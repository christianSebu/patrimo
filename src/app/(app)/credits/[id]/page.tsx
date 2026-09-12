import { notFound } from "next/navigation";
import { getLoanDetail, currentRemainingCapital } from "@/lib/data/loans";
import {
  LOAN_TYPE_LABELS,
  AMORTIZATION_TYPE_LABELS,
  RATE_TYPE_LABELS,
  INSURANCE_BASE_LABELS,
  PHASE_TYPE_LABELS,
} from "@/lib/loan-labels";
import { formatEUR, formatDate } from "@/lib/format";
import { deleteLoanAction } from "../actions";

export default async function CreditDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const loan = await getLoanDetail(id);
  if (!loan) notFound();

  const crd = currentRemainingCapital({
    initialAmount: loan.initialAmount,
    schedules: loan.schedules.map((s) => ({ dueDate: s.dueDate, remainingAfter: s.remainingAfter })),
  });

  const totalInterest = loan.schedules.reduce((acc, s) => acc + Number(s.interestPart), 0);
  const totalInsurance = loan.schedules.reduce((acc, s) => acc + Number(s.insurancePart), 0);

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{loan.label}</h1>
        <p className="text-sm text-neutral-500">
          {LOAN_TYPE_LABELS[loan.loanType]} · {AMORTIZATION_TYPE_LABELS[loan.amortizationType]} ·{" "}
          {RATE_TYPE_LABELS[loan.rateType]}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Capital restant dû</div>
          <div className="font-mono text-lg tabular-nums">{formatEUR(crd)}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Capital emprunté</div>
          <div className="font-mono text-lg tabular-nums">{formatEUR(loan.initialAmount.toString())}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Mensualité (hors ass.)</div>
          <div className="font-mono text-lg tabular-nums">{formatEUR(loan.monthlyPayment.toString())}</div>
        </div>
        <div className="rounded-md border border-neutral-200 p-3 dark:border-neutral-800">
          <div className="text-xs text-neutral-500">Taux</div>
          <div className="font-mono text-lg tabular-nums">{loan.interestRate.toString()}%</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm text-neutral-600 dark:text-neutral-400">
        <div>Déblocage : {formatDate(loan.startDate)}</div>
        <div>1ère échéance : {formatDate(loan.firstPaymentDate)}</div>
        <div>Échéance finale : {formatDate(loan.endDate)}</div>
        <div>Durée : {loan.durationMonths} mois</div>
        <div>Base assurance : {INSURANCE_BASE_LABELS[loan.insuranceBase]} ({loan.insuranceRate.toString()}%)</div>
        <div>Coût total intérêts : {formatEUR(totalInterest)}</div>
        <div>Coût total assurance : {formatEUR(totalInsurance)}</div>
      </div>

      {loan.phases.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Phases</h2>
          <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
            {loan.phases.map((phase) => (
              <div key={phase.id} className="flex items-center justify-between px-3 py-2">
                <span>
                  {phase.sequence}. {PHASE_TYPE_LABELS[phase.phaseType]}
                </span>
                <span className="text-neutral-500">
                  {formatDate(phase.startDate)} → {formatDate(phase.endDate)}
                  {phase.paymentAmount ? ` · ${formatEUR(phase.paymentAmount.toString())}/mois` : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-neutral-500">Tableau d&apos;amortissement</h2>
        <div className="max-h-[32rem] overflow-y-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-neutral-50 text-xs text-neutral-500 dark:bg-neutral-900">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Échéance</th>
                <th className="px-3 py-2 text-right">Capital</th>
                <th className="px-3 py-2 text-right">Intérêts</th>
                <th className="px-3 py-2 text-right">Assurance</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">CRD après</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {loan.schedules.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-1.5 text-neutral-500">{row.installmentNumber}</td>
                  <td className="px-3 py-1.5 text-neutral-500">{formatDate(row.dueDate)}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatEUR(row.principalPart.toString())}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatEUR(row.interestPart.toString())}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatEUR(row.insurancePart.toString())}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatEUR(row.totalPayment.toString())}
                  </td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                    {formatEUR(row.remainingAfter.toString())}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-4 dark:border-neutral-800">
        <form
          action={async () => {
            "use server";
            await deleteLoanAction(loan.id);
          }}
        >
          <button
            type="submit"
            className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
          >
            Supprimer ce crédit
          </button>
        </form>
      </div>
    </div>
  );
}
