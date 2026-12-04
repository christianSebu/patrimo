import { test } from "node:test";
import assert from "node:assert/strict";
import { chaineDepuisCode } from "./client";

test("code crypto d'une position : Trade Republic (XF000BTC0017) ou symbole seul", () => {
  assert.equal(chaineDepuisCode("XF000BTC0017"), "BTC");
  assert.equal(chaineDepuisCode("XF000XRP0018"), "XRP");
  assert.equal(chaineDepuisCode("eth"), "ETH");
  // Un vrai ISIN, ou une crypto que CoinGecko ne suit pas ici : pas une crypto.
  assert.equal(chaineDepuisCode("US0231351067"), null);
  assert.equal(chaineDepuisCode("XF000DOGE001"), null);
});
