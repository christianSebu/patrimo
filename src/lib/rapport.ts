import { remainingCapitalAt } from "@/lib/loans/schedule";

// Logique pure du rapport annuel (issue #38) : le reste est repris tel quel
// des calculs du Budget et du Tableau de bord, pour des chiffres identiques.

type Echeance = { dueDate: Date; interestPart: number; insurancePart: number; remainingAfter: number };
export type CreditPourRapport = { startDate: Date; initialAmount: number; schedules: Echeance[] };
export type ResumeCredit = { resteDebut: number; resteFin: number; interets: number; assurance: number };

const arrondi = (n: number) => Math.round(n * 100) / 100;

// Reste dû au début et à la fin de la période (0 avant le déblocage, comme
// loanRemainingAt du tableau de bord) et intérêts et assurance des échéances
// tombées entre les deux. `fin` = 31 décembre, ou aujourd'hui pour l'année en cours.
export function resumeCredit(credit: CreditPourRapport, debut: Date, fin: Date): ResumeCredit {
  const resteAu = (date: Date) =>
    date.getTime() < credit.startDate.getTime() ? 0 : remainingCapitalAt(credit.schedules, credit.initialAmount, date);
  const payees = credit.schedules.filter(
    (s) => s.dueDate.getTime() >= debut.getTime() && s.dueDate.getTime() <= fin.getTime()
  );
  return {
    resteDebut: arrondi(resteAu(debut)),
    resteFin: arrondi(resteAu(fin)),
    interets: arrondi(payees.reduce((s, e) => s + e.interestPart, 0)),
    assurance: arrondi(payees.reduce((s, e) => s + e.insurancePart, 0)),
  };
}
