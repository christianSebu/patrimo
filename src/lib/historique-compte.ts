import { addMonths } from "@/lib/loans/schedule";
import type { NetWorthHistoryPoint } from "@/components/net-worth-chart";

type Releve = { valuationDate: Date; balance: number };

// Valeur d'un compte à une date donnée : dernier relevé <= date.
// 0 si aucun (compte pas encore valorisé, ou pas encore existant, à cette date).
export function accountValueAt(snapshots: Releve[], date: Date): number {
  const past = snapshots
    .filter((s) => s.valuationDate.getTime() <= date.getTime())
    .sort((a, b) => b.valuationDate.getTime() - a.valuationDate.getTime());
  return past.length > 0 ? past[0].balance : 0;
}

const MONTH_LABEL = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" });

// Courbe d'un compte : un point par mois sur `mois` mois, jamais avant son premier relevé.
export function soldesMensuels(snapshots: Releve[], now: Date, mois = 12): NetWorthHistoryPoint[] {
  if (snapshots.length === 0) return [];
  const debut = Math.min(...snapshots.map((s) => s.valuationDate.getTime()));
  return Array.from({ length: mois }, (_, k) => addMonths(now, k - mois + 1))
    .filter((date) => date.getTime() >= debut)
    .map((date) => ({ month: MONTH_LABEL.format(date), netWorth: accountValueAt(snapshots, date) }));
}
