// Capacité d'emprunt (#57) : taux d'endettement actuel et montant encore
// empruntable pour un nouveau projet. Logique pure, aucune écriture.
// Estimation indicative : chaque banque applique ses propres règles.

export const SEUIL_ENDETTEMENT_DEFAUT = 35; // %, assurance comprise
export const PART_LOYERS_DEFAUT = 70; // % des loyers retenus par les banques
export const MOIS_REVENUS = 6;

const round2 = (n: number) => Math.round(n * 100) / 100;

// Revenus mensuels moyens : loyers retenus à `partLoyers` %, le reste en
// entier, divisés par le nombre de mois complets qui ont des revenus (6 au plus).
export function revenusMensuels(total: number, loyers: number, partLoyers: number, moisAvecDonnees: number): number {
  const mois = Math.min(moisAvecDonnees, MOIS_REVENUS);
  if (mois <= 0) return 0;
  return round2((total - loyers + (loyers * partLoyers) / 100) / mois);
}

// Capital empruntable pour une mensualité donnée, assurance comprise. Taux
// annuels en % ; assurance calculée sur le capital emprunté (le cas le plus
// courant), donc déduite de la mensualité avant l'annuité.
export function capitalPourMensualite(mensualite: number, dureeMois: number, tauxAnnuel: number, tauxAssurance: number): number {
  if (mensualite <= 0 || dureeMois <= 0) return 0;
  const r = tauxAnnuel / 100 / 12;
  const facteurAnnuite = r === 0 ? 1 / dureeMois : r / (1 - (1 + r) ** -dureeMois);
  return round2(mensualite / (facteurAnnuite + tauxAssurance / 100 / 12));
}

export type CapaciteEmprunt = {
  tauxEndettement: number | null; // %, charges actuelles / revenus
  mensualiteDisponible: number; // 0 si le seuil est déjà dépassé
  montantEmpruntable: number;
  resteAVivre: number | null; // revenus − charges − nouvelle mensualité
};

export function capaciteEmprunt(p: {
  revenus: number;
  charges: number;
  seuil: number;
  dureeMois: number;
  taux: number;
  tauxAssurance: number;
}): CapaciteEmprunt {
  if (p.revenus <= 0) return { tauxEndettement: null, mensualiteDisponible: 0, montantEmpruntable: 0, resteAVivre: null };
  const mensualiteDisponible = round2(Math.max(0, (p.seuil / 100) * p.revenus - p.charges));
  return {
    tauxEndettement: round2((p.charges / p.revenus) * 100),
    mensualiteDisponible,
    montantEmpruntable: capitalPourMensualite(mensualiteDisponible, p.dureeMois, p.taux, p.tauxAssurance),
    resteAVivre: round2(p.revenus - p.charges - mensualiteDisponible),
  };
}
