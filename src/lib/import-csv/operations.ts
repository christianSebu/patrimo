import { lireCsv } from "./csv";
import { lireDate, lireMontant, type Reglages } from "./reglages";

export type OperationLue = { bookingDate: Date; amount: number; label: string };
export type Illisible = { ligne: number; raison: string };

const DATE_MIN = Date.UTC(1990, 0, 1);

// Arrondi au centime, demi vers l'extérieur ; toPrecision absorbe l'erreur
// binaire (12,505 × 100 = 1250,4999…).
const auCentime = (n: number) => (Math.sign(n) * Math.round(Number((Math.abs(n) * 100).toPrecision(12)))) / 100;

function montantDe(champs: string[], r: Reglages): number | string {
  if (r.montant.mode === "signe") {
    const m = lireMontant(champs[r.montant.col] ?? "");
    return m === null ? "montant illisible" : m;
  }
  const debit = lireMontant(champs[r.montant.colDebit] ?? "");
  const credit = lireMontant(champs[r.montant.colCredit] ?? "");
  if (debit !== null && credit !== null && debit !== 0 && credit !== 0) return "débit et crédit remplis";
  if (debit !== null && debit !== 0) return -Math.abs(debit);
  if (credit !== null) return Math.abs(credit);
  return debit === 0 ? 0 : "montant illisible";
}

// Lignes du relevé → opérations, lignes refusées (numéro dans le fichier,
// 1 = première ligne) et solde de la ligne la plus récente.
export function convertir(
  texte: string,
  r: Reglages,
  aujourdhui: Date
): { operations: OperationLue[]; illisibles: Illisible[]; solde: { date: Date; valeur: number } | null } {
  const operations: OperationLue[] = [];
  const illisibles: Illisible[] = [];
  let solde: { date: Date; valeur: number } | null = null;

  lireCsv(texte, r.separateur).forEach((champs, i) => {
    if (i <= r.lignesIgnorees) return; // préambule et en-tête
    if (champs.every((c) => c === "")) return;
    const ligne = i + 1;
    const date = lireDate(champs[r.colDate] ?? "", r.formatDate);
    if (!date) return void illisibles.push({ ligne, raison: "date illisible" });
    if (date.getTime() < DATE_MIN || date.getTime() > aujourdhui.getTime()) {
      return void illisibles.push({ ligne, raison: "date hors période (avant 1990 ou future)" });
    }
    const label = champs[r.colLibelle] ?? "";
    if (!label) return void illisibles.push({ ligne, raison: "libellé vide" });
    const montant = montantDe(champs, r);
    if (typeof montant === "string") return void illisibles.push({ ligne, raison: montant });

    const amount = auCentime(r.inverserSigne ? -montant : montant);
    operations.push({ bookingDate: date, amount, label });
    if (r.colSolde !== null) {
      const valeur = lireMontant(champs[r.colSolde] ?? "");
      if (valeur !== null && (!solde || date.getTime() >= solde.date.getTime())) solde = { date, valeur: auCentime(valeur) };
    }
  });

  return { operations, illisibles, solde };
}
