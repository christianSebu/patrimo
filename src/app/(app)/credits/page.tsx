import Link from "next/link";
import { listLoansByOwner, currentRemainingCapital } from "@/lib/data/loans";
import { AMORTIZATION_TYPE_LABELS } from "@/lib/loan-labels";
import { formatEUR, formatDate } from "@/lib/format";
import { prisma } from "@/lib/db";

export default async function CreditsPage() {
  const owners = await listLoansByOwner();

  // CRD dérivé de l'échéancier : on récupère les schedules pour chaque prêt.
  const loanIds = owners.flatMap((o) => o.loans.map((l) => l.id));
  const schedules = await prisma.loanSchedule.findMany({
    where: { loanId: { in: loanIds } },
    select: { loanId: true, dueDate: true, remainingAfter: true },
  });
  const schedulesByLoan = new Map<string, typeof schedules>();
  for (const s of schedules) {
    schedulesByLoan.set(s.loanId, [...(schedulesByLoan.get(s.loanId) ?? []), s]);
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Crédits</h1>
        <div className="flex items-center gap-2">
          <Link
            href="/credits/simulation"
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
          >
            Comparateur
          </Link>
          <Link
            href="/credits/nouveau"
            className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            + Nouveau crédit
          </Link>
        </div>
      </div>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-neutral-500">
            {owner.name}
            {owner.legalName ? ` — ${owner.legalName}` : ""}
          </h2>
          {owner.loans.length === 0 ? (
            <p className="text-sm text-neutral-400">Aucun crédit.</p>
          ) : (
            <div className="divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
              {owner.loans.map((loan) => {
                const rows = (schedulesByLoan.get(loan.id) ?? []).map((s) => ({
                  dueDate: s.dueDate,
                  remainingAfter: Number(s.remainingAfter),
                }));
                const crd = currentRemainingCapital(
                  { initialAmount: loan.initialAmount, schedules: rows },
                  new Date()
                );
                return (
                  <Link
                    key={loan.id}
                    href={`/credits/${loan.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-neutral-50 dark:hover:bg-neutral-900"
                  >
                    <div>
                      <div className="text-sm font-medium">{loan.label}</div>
                      <div className="text-xs text-neutral-500">
                        {AMORTIZATION_TYPE_LABELS[loan.amortizationType]} · {loan.interestRate.toString()}%
                        {loan.property && ` · ${loan.property.label}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm tabular-nums">{formatEUR(crd)}</div>
                      <div className="text-xs text-neutral-500">
                        échéance finale {formatDate(loan.endDate)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
