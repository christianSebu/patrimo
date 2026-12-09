import { test } from "node:test";
import assert from "node:assert/strict";
import { DELAI_INACTIVITE_MS, inactif } from "./session";

test("déconnexion après 15 minutes sans activité", () => {
  assert.equal(DELAI_INACTIVITE_MS, 15 * 60 * 1000);
  const t0 = Date.UTC(2026, 11, 9, 10, 0);
  assert.equal(inactif(t0, t0 + 14 * 60 * 1000), false);
  assert.equal(inactif(t0, t0 + 15 * 60 * 1000), true);
  assert.equal(inactif(t0, t0 + 3 * 3600 * 1000), true); // appli en arrière-plan sur le téléphone
});
