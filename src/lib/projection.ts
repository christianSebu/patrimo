// Projection du patrimoine (issue #32) et coût des frais d'enveloppe (issue #34)
// — logique pure, testée dans projection.test.ts. Aucune écriture en base.

const arrondi = (n: number) => Math.round(n * 100) / 100;

// --- Frais (#34) ---------------------------------------------------------------

// Coût des frais de gestion annuels d'un contrat (assurance-vie, PER…) :
// ce qu'ils prélèvent cette année, et le manque à gagner après n années
// (capital sans frais − capital avec frais, intérêts composés, sans versement).
export function coutFrais(valeur: number, fraisPct: number, rendementPct: number, annees: number) {
  const r = rendementPct / 100;
  const f = fraisPct / 100;
  return {
    annuel: arrondi(valeur * f),
    cumule: arrondi(valeur * Math.pow(1 + r, annees) - valeur * Math.pow(1 + r - f, annees)),
  };
}

// Frais moyens des placements, pondérés par la valeur de chaque contrat (en %).
export function fraisPonderes(contrats: { valeur: number; fraisPct: number | null }[]): number {
  const total = contrats.reduce((s, c) => s + c.valeur, 0);
  if (total <= 0) return 0;
  return arrondi((contrats.reduce((s, c) => s + c.valeur * (c.fraisPct ?? 0), 0) / total) * 1000) / 1000;
}

// --- Projection (#32) ------------------------------------------------------------

export type Depart = { placements: number; liquidites: number; immobilier: number; autres: number };

export type Hypotheses = {
  annees: number;
  epargneMensuelle: number; // ajoutée aux placements chaque année
  rendementPlacements: number; // %/an, brut
  fraisPlacements: number; // %/an, retranché du rendement
  rendementImmobilier: number; // %/an
};

export type PointProjection = { annee: number; placements: number; immobilier: number; liquidites: number; dettes: number; net: number };

// Année 0 = aujourd'hui. `dettes[i]` = capital restant dû dans i années (issu
// des vrais échéanciers) ; au-delà de sa longueur, 0 (crédits remboursés).
export function projeter(depart: Depart, h: Hypotheses, dettes: number[]): PointProjection[] {
  const net = (h.rendementPlacements - h.fraisPlacements) / 100;
  const points: PointProjection[] = [];
  let placements = depart.placements;
  let immobilier = depart.immobilier;
  for (let annee = 0; annee <= h.annees; annee++) {
    if (annee > 0) {
      // Rendement sur le capital de début d'année, épargne de l'année ajoutée en fin d'année.
      placements = placements * (1 + net) + h.epargneMensuelle * 12;
      immobilier = immobilier * (1 + h.rendementImmobilier / 100);
    }
    const dette = dettes[annee] ?? 0;
    points.push({
      annee,
      placements: arrondi(placements),
      immobilier: arrondi(immobilier),
      liquidites: arrondi(depart.liquidites),
      dettes: arrondi(dette),
      net: arrondi(placements + immobilier + depart.liquidites + depart.autres - dette),
    });
  }
  return points;
}

export const SCENARIOS = [
  { cle: "prudent", libelle: "Prudent", rendementPlacements: 3, rendementImmobilier: 0 },
  { cle: "median", libelle: "Médian", rendementPlacements: 5, rendementImmobilier: 1 },
  { cle: "optimiste", libelle: "Optimiste", rendementPlacements: 7, rendementImmobilier: 2 },
] as const;
