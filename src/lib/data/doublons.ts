// Reconnaître une même opération renvoyée par la banque sous deux libellés
// équivalents : espaces en trop, ou libellé provisoire puis définitif (le
// définitif ajoute la référence, le nom du donneur d'ordre, le contrat…).
// Module pur, sans base : testé seul.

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

export type LigneDoublon = {
  id: string;
  accountId: string;
  bookingDate: Date;
  amount: number;
  label: string;
  categoryId: string | null;
  miseDeCote: boolean;
};

// Doublons déjà en base (script de nettoyage) : même compte, même jour, même
// montant, libellés différents mais équivalents. Des libellés strictement
// identiques ne sont jamais touchés (achats répétés). Gardée : la ligne non
// mise de côté (la mise de côté servait à neutraliser le doublon à la main),
// puis le libellé le plus long (le définitif). La catégorie de la ligne
// retirée est reportée si la ligne gardée n'en a pas.
export function couplesDoublons(lignes: LigneDoublon[]) {
  const groupes = new Map<string, LigneDoublon[]>();
  for (const l of lignes) {
    const cle = `${l.accountId}|${l.bookingDate.toISOString()}|${l.amount.toFixed(2)}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), l]);
  }
  const couples: { garder: LigneDoublon; retirer: LigneDoublon; categorieAReporter?: string }[] = [];
  for (const groupe of groupes.values()) {
    if (groupe.length < 2) continue;
    const ordre = [...groupe].sort((a, b) => Number(a.miseDeCote) - Number(b.miseDeCote) || b.label.length - a.label.length);
    const pris = new Set<string>();
    for (const garder of ordre) {
      if (pris.has(garder.id)) continue;
      const retirer = ordre.find((m) => !pris.has(m.id) && m.id !== garder.id && m.label !== garder.label && memeLibelle(m.label, garder.label));
      if (!retirer) continue;
      pris.add(garder.id).add(retirer.id);
      couples.push({
        garder,
        retirer,
        ...(!garder.categoryId && retirer.categoryId ? { categorieAReporter: retirer.categoryId } : {}),
      });
    }
  }
  return couples;
}
