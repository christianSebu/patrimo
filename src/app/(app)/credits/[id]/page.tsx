import Link from "next/link";
import { notFound } from "next/navigation";
import { getLoanDetail, currentRemainingCapital, listLoanEvents, simulateLoanEvent } from "@/lib/data/loans";
import type { ApplyLoanEventInput } from "@/lib/data/loans";
import {
  LOAN_TYPE_LABELS,
  AMORTIZATION_TYPE_LABELS,
  RATE_TYPE_LABELS,
  INSURANCE_BASE_LABELS,
  PHASE_TYPE_LABELS,
  LOAN_EVENT_TYPE_LABELS,
} from "@/lib/loan-labels";
import { formatEUR, formatDate } from "@/lib/format";
import { deleteLoanAction, applyLoanEventAction } from "../actions";
import { EventFormFields } from "./event-fields";
import type { LoanEventType, PauseMode, PauseImpact } from "@/generated/prisma/client";

type SearchParams = Record<string, string | undefined>;

function parseSimulationInput(sp: SearchParams): ApplyLoanEventInput | null {
  const eventType = sp.eventType as LoanEventType | undefined;
  if (!eventType || !sp.effectiveDate) return null;
  const effectiveDate = new Date(sp.effectiveDate);
  if (Number.isNaN(effectiveDate.getTime())) return null;

  switch (eventType) {
    case "PAUSE": {
      if (!sp.endDate || !sp.pauseMode || !sp.impact) return null;
      return {
        eventType: "PAUSE",
        effectiveDate,
        endDate: new Date(sp.endDate),
        pauseMode: sp.pauseMode as PauseMode,
        pauseImpact: sp.impact as PauseImpact,
      };
    }
    case "MODULATION": {
      const n = Number(sp.newPaymentAmount);
      if (!Number.isFinite(n)) return null;
      return { eventType: "MODULATION", effectiveDate, newPaymentAmount: n };
    }
    case "REMB_ANTICIPE": {
      const n = Number(sp.amount);
      if (!Number.isFinite(n) || !sp.impact) return null;
      return {
        eventType: "REMB_ANTICIPE",
        effectiveDate,
        amount: n,
        impact: sp.impact as "ALLONGE_DUREE" | "AUGMENTE_ECHEANCES",
      };
    }
    case "REVISION_TAUX": {
      const n = Number(sp.newRate);
      if (!Number.isFinite(n)) return null;
      return { eventType: "REVISION_TAUX", effectiveDate, newRate: n };
    }
    case "RECALAGE": {
      const n = Number(sp.realRemainingCapital);
      if (!Number.isFinite(n)) return null;
      return { eventType: "RECALAGE", effectiveDate, realRemainingCapital: n };
    }
    default:
      return null;
  }
}

export default async function CreditDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const [loan, events] = await Promise.all([getLoanDetail(id), listLoanEvents(id)]);
  if (!loan) notFound();

  const simulationInput = parseSimulationInput(sp);
  const simulation = simulationInput ? await simulateLoanEvent(id, simulationInput).catch((e: Error) => e.message) : null;

  const crd = currentRemainingCapital({
    initialAmount: loan.initialAmount,
    schedules: loan.schedules.map((s) => ({ dueDate: s.dueDate, remainingAfter: s.remainingAfter })),
  });

  const totalInterest = loan.schedules.reduce((acc, s) => acc + Number(s.interestPart), 0);
  const totalInsurance = loan.schedules.reduce((acc, s) => acc + Number(s.insurancePart), 0);

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{loan.label}</h1>
          <p className="text-sm text-neutral-500">
            {LOAN_TYPE_LABELS[loan.loanType]} · {AMORTIZATION_TYPE_LABELS[loan.amortizationType]} ·{" "}
            {RATE_TYPE_LABELS[loan.rateType]}
          </p>
          {loan.property && (
            <p className="text-sm text-neutral-500">
              Finance :{" "}
              <Link href={`/biens/${loan.property.id}`} className="underline">
                {loan.property.label}
              </Link>
            </p>
          )}
        </div>
        <Link
          href={`/credits/${loan.id}/modifier`}
          className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          Modifier
        </Link>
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

      {events.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">Historique des événements</h2>
          <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
            {events.map((event) => (
              <div key={event.id} className="px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{LOAN_EVENT_TYPE_LABELS[event.eventType]}</span>
                  <span className="text-neutral-500">{formatDate(event.effectiveDate)}</span>
                </div>
                {event.note && <div className="text-xs text-neutral-500">{event.note}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="text-sm font-medium text-neutral-500">
          Simuler un événement <span className="text-neutral-400">(rien n&apos;est enregistré)</span>
        </h2>
        <form method="GET" className="space-y-3">
          <EventFormFields defaults={sp} />
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            Simuler
          </button>
        </form>

        {simulation && (
          <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-900">
            {typeof simulation === "string" ? (
              <p className="text-red-600">{simulation}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-neutral-500">Échéances restantes</div>
                  <div className="font-mono tabular-nums">
                    {simulation.currentRemainingCount} → {simulation.simulatedRemainingCount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Fin du prêt</div>
                  <div className="font-mono tabular-nums">
                    {formatDate(simulation.currentEndDate)} → {formatDate(simulation.simulatedEndDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Nouvelle mensualité</div>
                  <div className="font-mono tabular-nums">{formatEUR(simulation.newMonthlyPayment)}</div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">Coût restant (intérêts + assurance)</div>
                  <div className="font-mono tabular-nums">
                    {formatEUR(simulation.currentTotalRemainingCost)} → {formatEUR(simulation.simulatedTotalCost)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-neutral-500">
                    {simulation.interestSaved >= 0 ? "Économie" : "Surcoût"}
                  </div>
                  <div className={`font-mono tabular-nums ${simulation.interestSaved >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {formatEUR(Math.abs(simulation.interestSaved))}
                  </div>
                </div>
                {simulation.earlyRepaymentPenalty !== undefined && (
                  <div>
                    <div className="text-xs text-neutral-500">IRA indicative (plafond légal)</div>
                    <div className="font-mono tabular-nums">{formatEUR(simulation.earlyRepaymentPenalty)}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="text-sm font-medium text-neutral-500">Ajouter un événement</h2>
        <form
          action={async (formData: FormData) => {
            "use server";
            await applyLoanEventAction(loan.id, formData);
          }}
          className="space-y-3"
        >
          <EventFormFields />
          <div className="space-y-1">
            <label className="text-sm">Note</label>
            <input
              name="note"
              type="text"
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </div>

          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            Appliquer l&apos;événement
          </button>
        </form>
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
