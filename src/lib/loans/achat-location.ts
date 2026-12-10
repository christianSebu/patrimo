import { computeAmortissableSchedule } from "./schedule";

// Simulateur « acheter ou louer » (#44). Hors impôts sur les placements.
export type EntreeAchatLocation = {
  prix: number;
  apport: number;
  frais: number; // notaire, garantie, dossier
  taux: number; // % annuel
  dureeMois: number;
  assurance: number; // % annuel du capital emprunté
  loyer: number; // mensuel, logement équivalent
  chargesProprietaire: number; // annuelles : taxe foncière, charges non récupérables, entretien
  hausseprix: number; // % par an
  rendementEpargne: number; // % par an
  hausseLoyers: number; // % par an, loyers et charges
  fraisRevente: number; // % du prix de revente
};

export type LigneAchatLocation = {
  annee: number;
  acheter: number; // valeur nette de revente − capital restant dû
  louer: number; // apport placé + différences mensuelles capitalisées
  ecart: number; // acheter − louer
  mensualite: number; // assurance comprise, première échéance
};

const arrondi = (n: number) => Math.round(n * 100) / 100;

export function comparerAchatLocation(e: EntreeAchatLocation, annees: number): LigneAchatLocation[] {
  const emprunt = Math.max(0, e.prix + e.frais - e.apport);
  const echeancier =
    emprunt > 0
      ? computeAmortissableSchedule({
          initialAmount: emprunt,
          interestRate: e.taux,
          insuranceRate: e.assurance,
          insuranceBase: "CAPITAL_INITIAL",
          durationMonths: e.dureeMois,
          firstPaymentDate: new Date(Date.UTC(2000, 0, 1)),
          amortizationType: "AMORTISSABLE",
        })
      : [];
  const tauxMensuel = (1 + e.rendementEpargne / 100) ** (1 / 12) - 1;

  const lignes: LigneAchatLocation[] = [];
  let placement = e.apport;
  for (let mois = 1; mois <= annees * 12; mois++) {
    const indexation = (1 + e.hausseLoyers / 100) ** Math.floor((mois - 1) / 12);
    const coutProprietaire = (echeancier[mois - 1]?.totalPayment ?? 0) + (e.chargesProprietaire / 12) * indexation;
    placement = placement * (1 + tauxMensuel) + coutProprietaire - e.loyer * indexation;
    if (mois % 12) continue;
    const annee = mois / 12;
    const restantDu = echeancier[mois - 1]?.remainingAfter ?? 0;
    const acheter = arrondi(e.prix * (1 + e.hausseprix / 100) ** annee * (1 - e.fraisRevente / 100) - restantDu);
    const louer = arrondi(placement);
    lignes.push({ annee, acheter, louer, ecart: arrondi(acheter - louer), mensualite: echeancier[0]?.totalPayment ?? 0 });
  }
  return lignes;
}

/** Première année où acheter est gagnant, jusqu'à la fin du prêt ; null sinon. */
export function anneeRentable(lignes: LigneAchatLocation[], dureeAnnees: number): number | null {
  return lignes.find((l) => l.annee <= dureeAnnees && l.ecart > 0)?.annee ?? null;
}

/** Taux d'endettement en %, assurance comprise ; null sans revenus. */
export function tauxEndettement(mensualite: number, autresCredits: number, revenus: number): number | null {
  return revenus > 0 ? Math.round(((mensualite + autresCredits) / revenus) * 1000) / 10 : null;
}
