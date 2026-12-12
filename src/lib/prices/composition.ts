// Composition des ETF et des fonds (#48, étape 2) : répartition par pays, par
// secteur et par type d'actif, lue sur la page « Composition » de Boursorama
// (données Morningstar). Comme pour les cours (boursorama.ts), pas d'API
// officielle : page lue telle quelle, à surveiller si sa structure change.
import { extractQuoteHrefs } from "@/lib/prices/boursorama";

export type Part = { nom: string; part: number };
export type Composition = { pays: Part[]; secteurs: Part[]; actifs: Part[] };

// Orthographe de Boursorama → celle affichée dans Patrimo.
const RENOMMES: Record<string, string> = { "Etats-Unis": "États-Unis" };

// Chaque camembert porte un identifiant : regional (pays), sector, portfolio (types d'actif).
export function lireComposition(html: string): Composition {
  const lire = (id: string): Part[] => {
    const m = html.match(new RegExp(String.raw`"id":"${id}"\}[\s\S]{0,400}?"amChartData":(\[[^\]]*\])`));
    if (!m) return [];
    try {
      // Apostrophe échappée de la chaîne JavaScript (« d\' ») : invalide en JSON.
      const donnees = JSON.parse(m[1].split(String.fromCharCode(92, 39)).join("'")) as { name: unknown; value: unknown }[];
      return donnees
        .filter((d) => typeof d.name === "string" && typeof d.value === "number" && d.value > 0)
        .map((d) => ({ nom: RENOMMES[d.name as string] ?? (d.name as string), part: d.value as number }));
    } catch {
      return [];
    }
  };
  return { pays: lire("regional"), secteurs: lire("sector"), actifs: lire("portfolio") };
}

// Page de composition d'un ETF (trackers) ou d'un fonds (opcvm) ; null pour une action.
export function hrefComposition(hrefs: string[]): string | null {
  const fonds = hrefs.find((h) => /^\/bourse\/(trackers|opcvm)\/cours\//.test(h));
  return fonds ? fonds.replace("/cours/", "/cours/composition/") : null;
}

// Pays d'une action d'après le préfixe de son ISIN (pays de l'émetteur).
const PAYS_ISIN: Record<string, string> = {
  FR: "France", US: "États-Unis", DE: "Allemagne", NL: "Pays-Bas", GB: "Royaume-Uni", IT: "Italie",
  ES: "Espagne", CH: "Suisse", BE: "Belgique", JP: "Japon", CA: "Canada", IE: "Irlande", LU: "Luxembourg",
  SE: "Suède", DK: "Danemark", FI: "Finlande", NO: "Norvège", AT: "Autriche", PT: "Portugal", AU: "Australie",
  CN: "Chine", HK: "Hong Kong", TW: "Taïwan", KR: "Corée du Sud", IN: "Inde", BR: "Brésil",
};
export const paysIsin = (isin: string): string | null => PAYS_ISIN[isin.slice(0, 2).toUpperCase()] ?? null;

const options = (): RequestInit => ({ signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });

/** Composition d'un ETF ou d'un fonds ; null si l'ISIN est une action (pas de page de composition). */
export async function chargerComposition(isin: string): Promise<Composition | null> {
  const recherche = await fetch(`https://www.boursorama.com/recherche/ajax?query=${encodeURIComponent(isin)}`, options());
  if (!recherche.ok) throw new Error(`Boursorama ${recherche.status} : recherche impossible pour ${isin}.`);
  const hrefs = extractQuoteHrefs(await recherche.text());
  // Aucun résultat : page de recherche changée ou ISIN inconnu, pas une action. On réessaiera.
  if (hrefs.length === 0) throw new Error(`Boursorama : aucun résultat pour ${isin}.`);
  const href = hrefComposition(hrefs);
  if (!href) return null;
  const page = await fetch(`https://www.boursorama.com${href}`, options());
  if (!page.ok) throw new Error(`Boursorama ${page.status} : composition introuvable pour ${isin}.`);
  return lireComposition(await page.text());
}
