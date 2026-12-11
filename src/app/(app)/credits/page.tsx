import { libelleDetenteur } from "@/lib/societes";
import Link from "next/link";
import { listLoansByOwner, currentRemainingCapital } from "@/lib/data/loans";
import { AMORTIZATION_TYPE_LABELS } from "@/lib/loan-labels";
import { formatDate, formatPourcent } from "@/lib/format";
import { Amount } from "@/components/amount";
import { prisma } from "@/lib/db";
import { EnTete } from "@/components/mise-en-page";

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
      <EnTete
        etiquette="Crédits en cours"
        titre="Passif"
        description="Le reste dû est calculé sur l'échéancier de chaque crédit, à la date du jour."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/credits/simulation"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            Comparateur
          </Link>
          <Link
            href="/credits/simulation/achat-location"
            className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            Acheter ou louer
          </Link>
          <Link
            href="/credits/nouveau"
            className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            + Nouveau crédit
          </Link>
        </div>
      </EnTete>

      {owners.map((owner) => (
        <section key={owner.id} className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">
            {libelleDetenteur(owner)}
          </h2>
          {owner.loans.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun crédit.</p>
          ) : (
            <div className="apparition divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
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
                    className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted"
                  >
                    <div>
                      <div className="text-sm font-medium">{loan.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {AMORTIZATION_TYPE_LABELS[loan.amortizationType]} · {formatPourcent(Number(loan.interestRate), { decimales: 4 })}
                        {loan.property && ` · ${loan.property.label}`}
                        {loan.otherAsset && ` · ${loan.otherAsset.label}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm tabular-nums">
                        <Amount value={crd} />
                      </div>
                      <div className="text-xs text-muted-foreground">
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
