// Performance des placements (issue #33) — logique pure, testée dans performance.test.ts.

export type LignePerformance = { quantity: number | null; unitValue: number | null; averageCost: number | null };

export type Performance = { investi: number; valeur: number; plusValue: number; pourcent: number | null };

const arrondi = (n: number) => Math.round(n * 100) / 100;

// Plus/moins-value latente d'une ligne. null sans PRU, quantité ou cours :
// on n'invente jamais un gain qu'on ne peut pas calculer.
export function performanceLigne(l: LignePerformance): Performance | null {
  if (l.averageCost === null || l.quantity === null || l.unitValue === null) return null;
  const investi = l.quantity * l.averageCost;
  const valeur = l.quantity * l.unitValue;
  return {
    investi: arrondi(investi),
    valeur: arrondi(valeur),
    plusValue: arrondi(valeur - investi),
    pourcent: investi > 0 ? arrondi(((valeur - investi) / investi) * 100) : null,
  };
}

// Total d'une enveloppe (PEA, PER…) sur les seules lignes dont le PRU est
// connu ; le nombre de lignes ignorées est renvoyé pour l'afficher.
export function performanceEnveloppe(lignes: LignePerformance[]): Performance & { lignesSansPru: number } {
  let investi = 0;
  let valeur = 0;
  let lignesSansPru = 0;
  for (const l of lignes) {
    const p = performanceLigne(l);
    if (!p) {
      lignesSansPru++;
      continue;
    }
    investi += p.investi;
    valeur += p.valeur;
  }
  return {
    investi: arrondi(investi),
    valeur: arrondi(valeur),
    plusValue: arrondi(valeur - investi),
    pourcent: investi > 0 ? arrondi(((valeur - investi) / investi) * 100) : null,
    lignesSansPru,
  };
}
