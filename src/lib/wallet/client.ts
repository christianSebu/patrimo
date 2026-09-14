// Solde de wallets crypto self-custody (Ledger, etc.). Pas de DSP2 pour la
// crypto : chaque blockchain a sa propre API publique, interrogée avec
// uniquement l'adresse publique — aucune clé privée/secrète nécessaire,
// contrairement à un exchange centralisé (Binance/Coinbase, non couvert ici).
import type { CryptoChain } from "@/generated/prisma/client";

async function getBtcBalance(address: string): Promise<number> {
  const res = await fetch(`https://blockstream.info/api/address/${encodeURIComponent(address)}`);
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
  });
  if (!res.ok) throw new Error(`RPC Ethereum ${res.status} : impossible de lire le solde.`);
  const data = (await res.json()) as { result?: string; error?: { message: string } };
  if (!data.result) throw new Error(data.error?.message ?? "Réponse RPC Ethereum invalide.");
  return weiToEth(BigInt(data.result));
}

export async function getChainBalance(chain: CryptoChain, address: string): Promise<number> {
  switch (chain) {
    case "BTC":
      return getBtcBalance(address);
    case "ETH":
      return getEthBalance(address);
  }
}

const COINGECKO_ID: Record<CryptoChain, string> = { BTC: "bitcoin", ETH: "ethereum" };

export async function getEurPrice(chain: CryptoChain): Promise<number> {
  const id = COINGECKO_ID[chain];
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=eur`);
  if (!res.ok) throw new Error(`CoinGecko ${res.status} : impossible de lire le cours.`);
  const data = (await res.json()) as Record<string, { eur: number }>;
  const price = data[id]?.eur;
  if (price === undefined) throw new Error("Cours introuvable dans la réponse CoinGecko.");
  return price;
}
