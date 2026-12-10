import type { SocieteIndice } from "@/lib/carte-placements";

// Composition et cours des indices que la carte intégrée de TradingView n'a
// pas le droit d'afficher (Euronext, Stoxx, Tokyo). Source : le service de
// recherche d'actions de TradingView (celui de leur propre site), différé.
// shortcut: interface non officielle, tolérée pour un usage personnel ; si
// elle change ou se ferme, ces cartes affichent une erreur — passer alors à
// un fournisseur de données payant.
const SCANNER = "https://scanner.tradingview.com/global/scan";
const COLONNES = ["name", "description", "market_cap_basic", "change", "sector.tr"];

export const INDICES_MAISON: Record<string, string> = {
  CAC40: "SYML:EURONEXT;PX1",
  SBF120: "SYML:EURONEXT;PX4",
  SX5E: "SYML:TVC;SX5E",
  SXXP: "SYML:TVC;SXXP",
  NI225: "SYML:TVC;NI225",
};

const texte = (v: unknown) => (typeof v === "string" && v ? v : null);
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function lireReponseScanner(json: unknown): SocieteIndice[] {
  const data = (json as { data?: unknown })?.data;
  if (!Array.isArray(data)) throw new Error("Réponse inattendue du service de cours.");
  return data.flatMap((ligne) => {
    const d = (ligne as { d?: unknown })?.d;
    if (!Array.isArray(d) || !texte(d[0])) return [];
    return [{ ticker: d[0], symbole: texte((ligne as { s?: unknown }).s), nom: texte(d[1]) ?? d[0], capitalisation: nombre(d[2]), variation: nombre(d[3]), secteur: texte(d[4]) }];
  });
}

// Cours différés : gardés 5 minutes, pour ne pas solliciter le service à chaque affichage.
const DUREE_CACHE_MS = 5 * 60_000;
const cache = new Map<string, { depuis: number; societes: SocieteIndice[] }>();

export async function chargerIndice(code: string): Promise<SocieteIndice[]> {
  const symbolset = INDICES_MAISON[code];
  if (!symbolset) throw new Error(`Indice inconnu : ${code}.`);
  const enCache = cache.get(code);
  if (enCache && Date.now() - enCache.depuis < DUREE_CACHE_MS) return enCache.societes;

  const reponse = await fetch(SCANNER, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      columns: COLONNES,
      symbols: { symbolset: [symbolset] },
      options: { lang: "fr" },
      price_conversion: { to_currency: "eur" },
      range: [0, 1000],
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!reponse.ok) throw new Error(`Service de cours indisponible (${reponse.status}).`);
  const societes = lireReponseScanner(await reponse.json());
  cache.set(code, { depuis: Date.now(), societes });
  return societes;
}
