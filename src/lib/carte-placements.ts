// Carte des placements (page Marchés) : une case par ligne, taille = valeur,
// couleur = variation du jour ou plus-value depuis l'achat, regroupées par compte.

export type ModeCarte = "jour" | "achat";

export type LignePlacement = {
  enveloppe: string;
  label: string;
  valeur: number;
  variationJour: number | null;
  cours: number | null;
  pru: number | null;
  isin: string | null;
};

// lien : fiche de la valeur (nouvel onglet), si on sait l'identifier.
export type CasePlacement = { name: string; size: number; variation: number | null; enveloppe: string; lien: string | null };
export type GroupePlacement = { name: string; children: CasePlacement[] };

function variation(l: LignePlacement, mode: ModeCarte): number | null {
  if (mode === "jour") return l.variationJour;
  return l.cours !== null && l.pru ? Math.round((l.cours / l.pru - 1) * 10_000) / 100 : null;
}

// Cases regroupées par `groupe`, plus grosse d'abord, groupes du plus lourd au plus léger.
function regrouper(cases: (CasePlacement & { groupe: string })[]): GroupePlacement[] {
  const groupes = new Map<string, CasePlacement[]>();
  for (const { groupe, ...c } of cases) {
    if (c.size <= 0) continue;
    groupes.set(groupe, [...(groupes.get(groupe) ?? []), c]);
  }
  const total = (cases: CasePlacement[]) => cases.reduce((s, c) => s + c.size, 0);
  return [...groupes]
    .map(([name, cases]) => ({ name, children: cases.sort((a, b) => b.size - a.size) }))
    .sort((a, b) => total(b.children) - total(a.children));
}

export function carteParEnveloppe(lignes: LignePlacement[], mode: ModeCarte): GroupePlacement[] {
  return regrouper(
    lignes.map((l) => ({
      groupe: l.enveloppe,
      name: l.label,
      size: l.valeur,
      variation: variation(l, mode),
      enveloppe: l.enveloppe,
      // TradingView n'ouvre pas une fiche par ISIN ; Boursorama, si (actions, ETF, fonds).
      lien: l.isin ? `https://www.boursorama.com/recherche/?query=${encodeURIComponent(l.isin)}` : null,
    }))
  );
}

// Société d'un indice (page Marchés) : capitalisation en euros, variation du jour en %.
export type SocieteIndice = {
  ticker: string;
  symbole: string | null; // « EURONEXT:MC », pour la page TradingView
  nom: string;
  secteur: string | null;
  capitalisation: number | null;
  variation: number | null;
};

// Carte d'un indice : une case par société (code affiché, nom en détail), par secteur.
export function carteParSecteur(societes: SocieteIndice[]): GroupePlacement[] {
  return regrouper(
    societes.map((s) => ({
      groupe: s.secteur ?? "Autres",
      name: /^\d+$/.test(s.ticker) ? s.nom : s.ticker, // Tokyo : codes chiffrés illisibles
      size: s.capitalisation ?? 0,
      variation: s.variation,
      enveloppe: s.nom,
      lien: s.symbole ? `https://www.tradingview.com/symbols/${encodeURIComponent(s.symbole.replace(":", "-"))}/` : null,
    }))
  );
}

export type Rect = { x: number; y: number; w: number; h: number };

const somme = (v: number[]) => v.reduce((s, x) => s + x, 0);

// Pire rapport largeur/hauteur d'une rangée d'aires posée le long d'un côté.
function pireRapport(rangee: number[], cote: number): number {
  const s = somme(rangee);
  return Math.max((cote * cote * Math.max(...rangee)) / (s * s), (s * s) / (cote * cote * Math.min(...rangee)));
}

// Disposition « squarified » (Bruls et al.) : des cases aussi carrées que
// possible, d'aire proportionnelle à chaque valeur. Valeurs triées de la plus
// grande à la plus petite ; une case par valeur, dans le même ordre.
export function disposer(valeurs: number[], zone: Rect): Rect[] {
  const total = somme(valeurs);
  if (total <= 0) return valeurs.map(() => ({ x: zone.x, y: zone.y, w: 0, h: 0 }));
  const aires = valeurs.map((v) => (v / total) * zone.w * zone.h);
  const cases: Rect[] = [];
  let reste = { ...zone };
  let i = 0;
  while (i < aires.length) {
    const cote = Math.min(reste.w, reste.h);
    const rangee = [aires[i]];
    while (i + rangee.length < aires.length && pireRapport([...rangee, aires[i + rangee.length]], cote) <= pireRapport(rangee, cote)) {
      rangee.push(aires[i + rangee.length]);
    }
    const epaisseur = somme(rangee) / cote;
    const enColonne = reste.w >= reste.h; // rangée le long du côté le plus court
    let position = 0;
    for (const aire of rangee) {
      const longueur = aire / epaisseur;
      cases.push(
        enColonne
          ? { x: reste.x, y: reste.y + position, w: epaisseur, h: longueur }
          : { x: reste.x + position, y: reste.y, w: longueur, h: epaisseur }
      );
      position += longueur;
    }
    reste = enColonne
      ? { x: reste.x + epaisseur, y: reste.y, w: reste.w - epaisseur, h: reste.h }
      : { x: reste.x, y: reste.y + epaisseur, w: reste.w, h: reste.h - epaisseur };
    i += rangee.length;
  }
  return cases;
}

// Couleurs d'une case, à la façon des cartes de TradingView : paliers francs
// (pas de dégradé délavé), du plus pâle au plus foncé quand la variation
// grandit. Mêmes teintes en thème clair et sombre, comme chez TradingView.
export const PALETTE_VARIATION = {
  baisse: ["#f7848e", "#f23645", "#c1222f", "#8c1a24"],
  hausse: ["#7fd3a5", "#42bd7f", "#089981", "#056656"],
} as const;

// `echelle` (en %) : variation à partir de laquelle la couleur est la plus
// foncée ; paliers à un tiers et deux tiers ; gris en dessous d'un quinzième.
export function couleurVariation(variation: number | null, echelle: number): { fond: string; texte: string } {
  const ecart = variation === null ? 0 : Math.abs(variation);
  if (variation === null || ecart < echelle / 15) return { fond: "var(--color-muted)", texte: "var(--color-foreground)" };
  const palier = ecart < echelle / 3 ? 0 : ecart < (2 * echelle) / 3 ? 1 : ecart < echelle ? 2 : 3;
  return { fond: PALETTE_VARIATION[variation < 0 ? "baisse" : "hausse"][palier], texte: "#ffffff" };
}
