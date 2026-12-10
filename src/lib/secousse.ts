// Détection du geste « secouer pour masquer » (#45), à partir des mesures
// `accelerationIncludingGravity` de l'événement devicemotion (m/s²).
const GRAVITE = 9.81;

type Mesure = { x: number | null; y: number | null; z: number | null };

/**
 * Renvoie une fonction à appeler à chaque mesure ; elle vaut true quand le
 * geste est reconnu : `secousses` pics à plus de `seuil` m/s² au-delà de la
 * gravité en moins de `fenetreMs`, chaque pic séparé d'au moins `ecartMs`.
 * La marche (pics de 3 à 6 m/s²) reste sous le seuil.
 */
export function detecteurSecousse({ seuil = 12, secousses = 3, fenetreMs = 2000, ecartMs = 250, pauseMs = 3000 } = {}) {
  let pics: number[] = [];
  let pauseJusqua = -Infinity;
  return ({ x, y, z }: Mesure, t: number): boolean => {
    if (x == null || y == null || z == null || t < pauseJusqua) return false;
    if (Math.abs(Math.hypot(x, y, z) - GRAVITE) < seuil) return false;
    if (pics.length && t - pics[pics.length - 1] < ecartMs) return false;
    pics = [...pics.filter((p) => t - p < fenetreMs), t];
    if (pics.length < secousses) return false;
    pics = [];
    pauseJusqua = t + pauseMs;
    return true;
  };
}
