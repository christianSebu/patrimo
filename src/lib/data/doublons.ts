// Reconnaître une même opération renvoyée par la banque sous deux libellés
// équivalents : espaces en trop, ou libellé provisoire puis définitif (le
// définitif ajoute la référence, le nom du donneur d'ordre, le contrat…).
// Module pur, sans base : testé seul. Utilisé par la synchro des transactions.

// Sous ce seuil, un libellé court est un préfixe trop générique
// (« VIR INST ») pour être pris pour le début d'un autre.
export const LONGUEUR_PREFIXE_MIN = 15;

export function normaliserLibelle(label: string): string {
  return label
    .toUpperCase()
    .replace(/\s+R[ÉE]F\s*:.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function memeLibelle(a: string, b: string): boolean {
  const na = normaliserLibelle(a);
  const nb = normaliserLibelle(b);
  if (na === nb) return true;
  const [court, long] = na.length <= nb.length ? [na, nb] : [nb, na];
  return court.length >= LONGUEUR_PREFIXE_MIN && long.startsWith(court);
}
