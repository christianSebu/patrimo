import { test } from "node:test";
import assert from "node:assert/strict";
import { chaineDepuisCode, getEurQuoteCrypto } from "./client";

test("code crypto d'une position : Trade Republic (XF000BTC0017) ou symbole seul", () => {
  assert.equal(chaineDepuisCode("XF000BTC0017"), "BTC");
  assert.equal(chaineDepuisCode("XF000XRP0018"), "XRP");
  assert.equal(chaineDepuisCode("eth"), "ETH");
  // Un vrai ISIN, ou une crypto que CoinGecko ne suit pas ici : pas une crypto.
  assert.equal(chaineDepuisCode("US0231351067"), null);
  assert.equal(chaineDepuisCode("XF000DOGE001"), null);
});

test("cours crypto : une seule demande à CoinGecko par crypto pendant une mise à jour", async () => {
  const appels: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    appels.push(url);
    return new Response(JSON.stringify({ solana: { eur: 50, eur_24h_change: 2 } }));
  }) as typeof fetch;
  try {
    const [a, b] = await Promise.all([getEurQuoteCrypto("SOL"), getEurQuoteCrypto("SOL")]);
    await getEurQuoteCrypto("SOL");
    assert.deepEqual(a, { price: 50, variation: 2 });
    assert.deepEqual(b, a);
    assert.equal(appels.length, 1);
  } finally {
    globalThis.fetch = original;
  }
});
