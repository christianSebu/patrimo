import { etatPlafond } from "@/lib/budget-calcul";
import { formatEUR } from "@/lib/format";

// Logique pure des alertes sur le téléphone (issue #36) : quoi envoyer. La
// clé identifie une alerte une fois pour toutes (table AlerteEnvoyee) : la
// même n'est jamais renvoyée le lendemain.

export type Alerte = { cle: string; titre: string; corps: string; url: string };

const VUES: Record<string, string> = { CONSOLIDE: "Consolidé", PERSONNEL: "Personnel", PROFESSIONNEL: "Professionnel" };

// Plafonds du mois atteints à 80 % ou dépassés (même règle que la page Budget).
export function alertesPlafonds(
  vue: string,
  mois: string,
  lignes: { categoryId: string; categoryName: string; value: number }[],
  plafonds: Map<string, number>
): Alerte[] {
  const alertes: Alerte[] = [];
  for (const ligne of lignes) {
    const plafond = plafonds.get(ligne.categoryId);
    if (plafond === undefined) continue;
    const { etat } = etatPlafond(ligne.value, plafond);
    if (etat === "ok") continue;
    alertes.push({
      cle: `plafond:${vue}:${mois}:${ligne.categoryId}:${etat}`,
      titre: `${etat === "depasse" ? "Plafond dépassé" : "Plafond à 80 %"} : ${ligne.categoryName}`,
      corps: `${formatEUR(ligne.value)} dépensés sur ${formatEUR(plafond)} ce mois-ci (${VUES[vue] ?? vue}).`,
      url: `/budget?vue=${vue}&mois=${mois}&periode=mois`,
    });
  }
  return alertes;
}

export type Operation = { id: string; label: string; amount: number; compte: string; accountId: string; bookingDate: Date };

// Pas l'id : une opération en attente est recréée (nouvel id) à chaque synchro.
const cleOperation = (type: string, t: Operation) =>
  `${type}:${t.accountId}:${t.bookingDate.toISOString().slice(0, 10)}:${t.amount.toFixed(2)}:${t.label}`;
const lienOperation = (t: Operation) => `/comptes/${t.accountId}?onglet=transactions`;

// Sorties d'au moins `seuil` euros parmi les nouvelles transactions.
export function alertesDepenses(transactions: Operation[], seuil: number): Alerte[] {
  return transactions
    .filter((t) => t.amount <= -seuil)
    .map((t) => ({
      cle: cleOperation("depense", t),
      titre: `Dépense de ${formatEUR(-t.amount)}`,
      corps: `${t.label} · ${t.compte}`,
      url: lienOperation(t),
    }));
}

// Toutes les entrées d'argent parmi les nouvelles transactions.
export function alertesVirementsRecus(transactions: Operation[]): Alerte[] {
  return transactions
    .filter((t) => t.amount > 0)
    .map((t) => ({
      cle: cleOperation("virement", t),
      titre: `Virement reçu : ${formatEUR(t.amount)}`,
      corps: `${t.label} · ${t.compte}`,
      url: lienOperation(t),
    }));
}
