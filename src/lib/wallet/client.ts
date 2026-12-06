// Solde de wallets crypto self-custody (Ledger, etc.). Pas de DSP2 pour la
// crypto : chaque blockchain a sa propre API publique, interrogée avec
// uniquement l'adresse publique — aucune clé privée/secrète nécessaire,
// contrairement à un exchange centralisé (Binance/Coinbase, non couvert ici).
import type { CryptoChain } from "@/generated/prisma/client";

// Timeout court et explicite sur chaque appel : ces API publiques peuvent
// être lentes ou bloquer le trafic d'IP de datacenter (Vercel) sans le dire
// clairement — mieux vaut échouer vite avec un message clair que de laisser
// la requête traîner jusqu'à la limite d'exécution de la fonction serverless.
function withTimeout(ms: number): RequestInit {
  return { signal: AbortSignal.timeout(ms) };
}

async function getBtcBalance(address: string): Promise<number> {
  const res = await fetch(`https://blockstream.info/api/address/${encodeURIComponent(address)}`, withTimeout(8000));
  if (!res.ok) throw new Error(`Blockstream ${res.status} : impossible de lire le solde Bitcoin.`);
  const data = (await res.json()) as {
    chain_stats: { funded_txo_sum: number; spent_txo_sum: number };
    mempool_stats: { funded_txo_sum: number; spent_txo_sum: number };
  };
  const sats =
    data.chain_stats.funded_txo_sum -
    data.chain_stats.spent_txo_sum +
    data.mempool_stats.funded_txo_sum -
    data.mempool_stats.spent_txo_sum;
  return sats / 1e8;
}

// Conversion wei → ETH sans passer par un Number(bigint) direct sur la
// valeur brute : au-delà de ~1 ETH, le wei dépasse Number.MAX_SAFE_INTEGER.
function weiToEth(wei: bigint): number {
  const WEI_PER_ETH = BigInt("1000000000000000000");
  const whole = wei / WEI_PER_ETH;
  const remainder = wei % WEI_PER_ETH;
  return Number(whole) + Number(remainder) / 1e18;
}

async function getEthBalance(address: string): Promise<number> {
  // Endpoint public, sans clé (testé en direct — Cloudflare's cloudflare-eth.com
  // renvoie une "Internal error" en 2026, plus fiable en pratique).
  const res = await fetch("https://ethereum.publicnode.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "eth_getBalance", params: [address, "latest"], id: 1 }),
    ...withTimeout(8000),
  });
  if (!res.ok) throw new Error(`RPC Ethereum ${res.status} : impossible de lire le solde.`);
  const data = (await res.json()) as { result?: string; error?: { message: string } };
  if (!data.result) throw new Error(data.error?.message ?? "Réponse RPC Ethereum invalide.");
  return weiToEth(BigInt(data.result));
}

async function getSolBalance(address: string): Promise<number> {
  // Le nœud officiel api.mainnet-beta.solana.com est explicitement documenté
  // comme non destiné à un usage applicatif (rate-limit agressif, souvent
  // hostile au trafic de datacenter) — PublicNode s'est montré plus fiable
  // en pratique pour ETH, on l'utilise aussi ici.
  const res = await fetch("https://solana-rpc.publicnode.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] }),
    ...withTimeout(8000),
  });
  if (!res.ok) throw new Error(`RPC Solana ${res.status} : impossible de lire le solde.`);
  const data = (await res.json()) as { result?: { value: number }; error?: { message: string } };
  if (data.result === undefined) throw new Error(data.error?.message ?? "Réponse RPC Solana invalide.");
  return data.result.value / 1e9; // lamports → SOL
}

async function getXrpBalance(address: string): Promise<number> {
  const res = await fetch("https://xrplcluster.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method: "account_info", params: [{ account: address, ledger_index: "validated" }] }),
    ...withTimeout(8000),
  });
  if (!res.ok) throw new Error(`XRPL ${res.status} : impossible de lire le solde.`);
  const data = (await res.json()) as {
    result: { account_data?: { Balance: string }; error?: string; error_message?: string };
  };
  if (!data.result.account_data) {
    throw new Error(data.result.error_message ?? data.result.error ?? "Réponse XRPL invalide.");
  }
  return Number(data.result.account_data.Balance) / 1e6; // drops → XRP
}

// Validation de forme par chaîne — attrape une adresse copiée-collée
// depuis la mauvaise app (ex. adresse Bitcoin collée pour un wallet
// Solana) avant même l'appel réseau, avec un message clair.
const ADDRESS_PATTERNS: Record<CryptoChain, { regex: RegExp; example: string }> = {
  BTC: { regex: /^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$|^bc1[a-z0-9]{25,62}$/, example: "1..., 3... ou bc1..." },
  ETH: { regex: /^0x[a-fA-F0-9]{40}$/, example: "0x..." },
  SOL: { regex: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, example: "base58, ex. 7xKX..." },
  XRP: { regex: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/, example: "commence par r..." },
};

export function validateAddressForChain(chain: CryptoChain, address: string): string | null {
  const { regex, example } = ADDRESS_PATTERNS[chain];
  if (!regex.test(address.trim())) {
    return `Cette adresse ne ressemble pas à une adresse ${chain} valide (format attendu : ${example}). Vérifie que tu n'as pas collé l'adresse d'une autre blockchain.`;
  }
  return null;
}

export async function getChainBalance(chain: CryptoChain, address: string): Promise<number> {
  switch (chain) {
    case "BTC":
      return getBtcBalance(address);
    case "ETH":
      return getEthBalance(address);
    case "SOL":
      return getSolBalance(address);
    case "XRP":
      return getXrpBalance(address);
  }
}

const COINGECKO_ID: Record<CryptoChain, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  XRP: "ripple",
};

// Crypto d'une position saisie dans un compte (crypto détenue sur une
// plateforme, sans adresse de wallet) : code Trade Republic « XF000BTC0017 »
// ou symbole seul « BTC ». null pour un vrai ISIN : cours Boursorama.
export function chaineDepuisCode(code: string): CryptoChain | null {
  const symbole = code.trim().toUpperCase().match(/^(?:XF000([A-Z]{3})\d{4}|([A-Z]{3}))$/);
  const chaine = symbole?.[1] ?? symbole?.[2];
  return chaine && chaine in COINGECKO_ID ? (chaine as CryptoChain) : null;
}

type CoursCrypto = { price: number; variation: number | null };

// Une crypto suivie à la fois en wallet et chez Trade Republic serait demandée
// deux fois par mise à jour : CoinGecko (offre gratuite) répond 429 au-delà de
// quelques appels rapprochés. Cours gardé 5 minutes, échec non gardé.
const DUREE_CACHE_MS = 5 * 60_000;
const cache = new Map<CryptoChain, { depuis: number; cours: Promise<CoursCrypto> }>();

// Cours EUR et variation sur 24 h (en %, null si absente).
export function getEurQuoteCrypto(chain: CryptoChain): Promise<CoursCrypto> {
  const enCache = cache.get(chain);
  if (enCache && Date.now() - enCache.depuis < DUREE_CACHE_MS) return enCache.cours;
  const cours = lireCoursCrypto(chain);
  cache.set(chain, { depuis: Date.now(), cours });
  cours.catch(() => cache.delete(chain));
  return cours;
}

async function lireCoursCrypto(chain: CryptoChain): Promise<CoursCrypto> {
  const id = COINGECKO_ID[chain];
  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=eur&include_24hr_change=true`,
    withTimeout(8000)
  );
  if (!res.ok) throw new Error(`CoinGecko ${res.status} : impossible de lire le cours.`);
  const data = (await res.json()) as Record<string, { eur: number; eur_24h_change?: number }>;
  const price = data[id]?.eur;
  if (price === undefined) throw new Error("Cours introuvable dans la réponse CoinGecko.");
  return { price, variation: data[id].eur_24h_change ?? null };
}
