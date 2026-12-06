// Cours EUR par ISIN via Boursorama — pas d'API officielle (comme pour la
// crypto, cf. src/lib/wallet/client.ts), donc scraping HTML des pages
// publiques. Choisi plutôt que Yahoo Finance : la recherche Yahoo par ISIN
// ne renvoie qu'UNE cotation (souvent Londres/USD), jamais la version
// Euronext EUR pourtant seule éligible PEA — testé en direct sur un ETF
// MSCI World. Boursorama renvoie toutes les cotations disponibles pour un
// ISIN, ce qui permet de choisir explicitement celle en EUR.
//
// Fragile par nature (pas de contrat d'API, dépend du markup actuel) — à
// surveiller si Boursorama change sa mise en page.

function withTimeout(ms: number): RequestInit {
  return { signal: AbortSignal.timeout(ms), headers: { "User-Agent": "Mozilla/5.0" } };
}

function parseFrenchNumber(raw: string): number {
  return Number(raw.trim().replace(/\s/g, "").replace(",", "."));
}

// Liens de cotation trouvés dans la page de recherche : /cours/1zMBG/ pour
// une action, /bourse/trackers/cours/… ou /bourse/opcvm/cours/… pour un ETF
// ou un fonds.
export function extractQuoteHrefs(html: string): string[] {
  const matches = html.matchAll(/href="((?:\/bourse\/[a-z]+)?\/cours\/[^"?/]+\/)"/g);
  const hrefs = [...matches].map((m) => m[1]);
  return [...new Set(hrefs)];
}

export type IsinQuote = { price: number; label: string; fraisCourants: number | null; variation: number | null };

// Variation du jour en % de la valeur : la première de la page, comme le
// cours (les bandeaux d'indices et de devises viennent après).
export function extraireVariation(html: string): number | null {
  const m = html.match(/data-ist-variation>\s*([+-]?[\d\s,.]+)\s*%/);
  if (!m) return null;
  const v = parseFrenchNumber(m[1]);
  return Number.isFinite(v) ? v : null;
}

// Frais annuels du support (%), lus sur la même page que le cours : « Frais
// courant(s) dont frais de gestion 1,51 % » pour un fonds (chiffre réel),
// sinon « Frais de gestion maximum 0,35 % » pour un ETF (maximum du
// prospectus, souvent le taux appliqué). null si la page ne les donne pas.
// Lu sur le texte de la page (balises retirées) : moins dépendant du markup.
export function extraireFraisCourants(html: string): number | null {
  const texte = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ");
  const m =
    texte.match(/Frais courants?(?: dont frais de gestion)? \*? ?(\d+(?:,\d+)?) ?%/i) ??
    texte.match(/Frais de gestion maximum \*? ?(\d+(?:,\d+)?) ?%/i);
  if (!m) return null;
  const taux = parseFrenchNumber(m[1]);
  return Number.isFinite(taux) && taux >= 0 && taux < 10 ? taux : null;
}

// Devise affichée à côté du cours ; le titre d'un tracker la donne aussi
// (« … - EUR, Cours Tracker IWDA »), pas celui d'une action.
export function coteEnEuros(html: string): boolean {
  const devise = html.match(/c-faceplate__price-currency">\s*([A-Z]{3})\s*</)?.[1];
  if (devise) return devise === "EUR";
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  return /[\s-]EUR[,\s]/.test(title);
}

// Essaie chaque cotation trouvée pour l'ISIN jusqu'à en trouver une en EUR
// (le titre de la page l'indique explicitement, ex. "... - EUR, Cours
// Tracker IWDA, Cotation Bourse Euronext Amsterdam"). Plafonné à 5 essais
// pour ne pas enchaîner trop de requêtes sur un ISIN ambigu.
export async function getEurQuoteForIsin(isin: string): Promise<IsinQuote> {
  const searchRes = await fetch(
    `https://www.boursorama.com/recherche/ajax?query=${encodeURIComponent(isin)}`,
    withTimeout(8000)
  );
  if (!searchRes.ok) throw new Error(`Boursorama ${searchRes.status} : recherche impossible pour ${isin}.`);
  const searchHtml = await searchRes.text();
  const hrefs = extractQuoteHrefs(searchHtml).slice(0, 5);
  if (hrefs.length === 0) {
    throw new Error(`Aucune cotation trouvée sur Boursorama pour l'ISIN ${isin}.`);
  }

  for (const href of hrefs) {
    const quoteRes = await fetch(`https://www.boursorama.com${href}`, withTimeout(8000));
    if (!quoteRes.ok) continue;
    const quoteHtml = await quoteRes.text();

    const title = quoteHtml.match(/<title>([^<]*)<\/title>/)?.[1]?.trim() ?? "";
    if (!coteEnEuros(quoteHtml)) continue; // pas la cotation en euros, on essaie la suivante

    const priceMatch = quoteHtml.match(/data-ist-last>([\d\s.,]+)</);
    if (!priceMatch) continue;
    const price = parseFrenchNumber(priceMatch[1]);
    if (!Number.isFinite(price) || price <= 0) continue;

    return { price, label: title, fraisCourants: extraireFraisCourants(quoteHtml), variation: extraireVariation(quoteHtml) };
  }

  throw new Error(`Aucune cotation en EUR trouvée sur Boursorama pour l'ISIN ${isin}.`);
}
