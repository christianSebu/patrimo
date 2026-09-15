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

// Liens de cotation trouvés dans la page de recherche — actions, trackers
// (ETF) et OPCVM (fonds) partagent le même motif d'URL.
function extractQuoteHrefs(html: string): string[] {
  const matches = html.matchAll(/href="(\/bourse\/[a-z]+\/cours\/[^"?]+\/)"/g);
  const hrefs = [...matches].map((m) => m[1]);
  return [...new Set(hrefs)];
}

export type IsinQuote = { price: number; label: string };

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

    const titleMatch = quoteHtml.match(/<title>([^<]*)<\/title>/);
    const title = titleMatch?.[1]?.trim() ?? "";
    if (!/[\s-]EUR[,\s]/.test(title)) continue; // pas la cotation en euros, on essaie la suivante

    const priceMatch = quoteHtml.match(/data-ist-last>([\d\s.,]+)</);
    if (!priceMatch) continue;
    const price = parseFrenchNumber(priceMatch[1]);
    if (!Number.isFinite(price) || price <= 0) continue;

    return { price, label: title };
  }

  throw new Error(`Aucune cotation en EUR trouvée sur Boursorama pour l'ISIN ${isin}.`);
}
