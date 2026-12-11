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
import { formatDate, formatPourcent } from "@/lib/format";
import { Amount } from "@/components/amount";
import { deleteLoanAction, applyLoanEventAction } from "../actions";
import { EventFormFields } from "./event-fields";
import type { LoanEventType, PauseMode, PauseImpact } from "@/generated/prisma/client";
import { EnTete } from "@/components/mise-en-page";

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
      <EnTete
        etiquette={`${LOAN_TYPE_LABELS[loan.loanType]} · ${AMORTIZATION_TYPE_LABELS[loan.amortizationType]} · ${RATE_TYPE_LABELS[loan.rateType]}`}
        titre={loan.label}
        description={
          loan.property ? (
            <>
              Finance :{" "}
              <Link href={`/biens/${loan.property.id}`} className="underline">
                {loan.property.label}
              </Link>
            </>
          ) : loan.otherAsset ? (
            <>
              Finance :{" "}
              <Link href={`/autres-actifs/${loan.otherAsset.id}`} className="underline">
                {loan.otherAsset.label}
              </Link>
            </>
          ) : undefined
        }
      >
        <Link
          href={`/credits/${loan.id}/modifier`}
          className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
        >
          Modifier
        </Link>
      </EnTete>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="apparition rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Capital restant dû</div>
          <div className="text-lg font-semibold tabular-nums">
            <Amount value={crd} />
          </div>
        </div>
        <div className="apparition rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Capital emprunté</div>
          <div className="text-lg font-semibold tabular-nums">
            <Amount value={loan.initialAmount.toString()} />
          </div>
        </div>
        <div className="apparition rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Mensualité (hors ass.)</div>
          <div className="text-lg font-semibold tabular-nums">
            <Amount value={loan.monthlyPayment.toString()} />
          </div>
        </div>
        <div className="apparition rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <div className="text-xs text-muted-foreground">Taux</div>
          <div className="text-lg font-semibold tabular-nums">{formatPourcent(Number(loan.interestRate), { decimales: 4 })}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
        <div>Déblocage : {formatDate(loan.startDate)}</div>
        <div>1ère échéance : {formatDate(loan.firstPaymentDate)}</div>
        <div>Échéance finale : {formatDate(loan.endDate)}</div>
        <div>Durée : {loan.durationMonths} mois</div>
        <div>Base assurance : {INSURANCE_BASE_LABELS[loan.insuranceBase]} ({formatPourcent(Number(loan.insuranceRate), { decimales: 4 })})</div>
        <div>
          Coût total intérêts : <Amount value={totalInterest} />
        </div>
        <div>
          Coût total assurance : <Amount value={totalInsurance} />
        </div>
      </div>

      {loan.phases.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Phases</h2>
          <div className="apparition divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
            {loan.phases.map((phase) => (
              <div key={phase.id} className="flex items-center justify-between px-3 py-2">
                <span>
                  {phase.sequence}. {PHASE_TYPE_LABELS[phase.phaseType]}
                </span>
                <span className="text-muted-foreground">
                  {formatDate(phase.startDate)} → {formatDate(phase.endDate)}
                  {phase.paymentAmount && (
                    <>
                      {" · "}
                      <Amount value={phase.paymentAmount.toString()} />/mois
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Tableau d&apos;amortissement</h2>
        <div className="apparition max-h-[32rem] overflow-y-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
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
            <tbody className="divide-y divide-border">
              {loan.schedules.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-1.5 text-muted-foreground">{row.installmentNumber}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{formatDate(row.dueDate)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <Amount value={row.principalPart.toString()} />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <Amount value={row.interestPart.toString()} />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <Amount value={row.insurancePart.toString()} />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <Amount value={row.totalPayment.toString()} />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <Amount value={row.remainingAfter.toString()} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {events.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Historique des événements</h2>
          <div className="apparition divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
            {events.map((event) => (
              <div key={event.id} className="px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{LOAN_EVENT_TYPE_LABELS[event.eventType]}</span>
                  <span className="text-muted-foreground">{formatDate(event.effectiveDate)}</span>
                </div>
                {event.note && <div className="text-xs text-muted-foreground">{event.note}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="apparition space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <h2 className="text-sm font-medium text-muted-foreground">
          Simuler un événement <span className="text-muted-foreground">(rien n&apos;est enregistré)</span>
        </h2>
        <form method="GET" className="space-y-3">
          <EventFormFields defaults={sp} />
          <button
            type="submit"
            className="rounded-lg border border-input px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Simuler
          </button>
        </form>

        {simulation && (
          <div className="apparition rounded-card border border-border bg-muted p-3 text-sm">
            {typeof simulation === "string" ? (
              <p className="text-negatif">{simulation}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <div className="text-xs text-muted-foreground">Échéances restantes</div>
                  <div className="text-xl font-semibold tabular-nums">
                    {simulation.currentRemainingCount} → {simulation.simulatedRemainingCount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Fin du prêt</div>
                  <div className="text-xl font-semibold tabular-nums">
                    {formatDate(simulation.currentEndDate)} → {formatDate(simulation.simulatedEndDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Nouvelle mensualité</div>
                  <div className="text-xl font-semibold tabular-nums">
                    <Amount value={simulation.newMonthlyPayment} />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Coût restant (intérêts + assurance)</div>
                  <div className="text-xl font-semibold tabular-nums">
                    <Amount value={simulation.currentTotalRemainingCost} /> →{" "}
                    <Amount value={simulation.simulatedTotalCost} />
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    {simulation.interestSaved >= 0 ? "Économie" : "Surcoût"}
                  </div>
                  <div className={`text-xl font-semibold tabular-nums ${simulation.interestSaved >= 0 ? "text-positif" : "text-negatif"}`}>
                    <Amount value={Math.abs(simulation.interestSaved)} />
                  </div>
                </div>
                {simulation.earlyRepaymentPenalty !== undefined && (
                  <div>
                    <div className="text-xs text-muted-foreground">IRA indicative (plafond légal)</div>
                    <div className="text-xl font-semibold tabular-nums">
                      <Amount value={simulation.earlyRepaymentPenalty} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="apparition space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <h2 className="text-sm font-medium text-muted-foreground">Ajouter un événement</h2>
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
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Appliquer l&apos;événement
          </button>
        </form>
      </div>

      <div className="border-t border-border pt-4">
        <form
          action={async () => {
            "use server";
            await deleteLoanAction(loan.id);
          }}
        >
          <button
            type="submit"
            className="rounded-lg border border-destructive/30 px-3 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
          >
            Supprimer ce crédit
          </button>
        </form>
      </div>
    </div>
  );
}
