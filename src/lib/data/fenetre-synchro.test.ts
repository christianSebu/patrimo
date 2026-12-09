import { test } from "node:test";
import assert from "node:assert/strict";
import { profondeurSynchro } from "./fenetre-synchro";

test("premier chargement : 1 an ; ensuite : 45 jours ; rechargement complet : 1 an", () => {
  assert.equal(profondeurSynchro(0), 365);
  assert.equal(profondeurSynchro(1), 45);
  assert.equal(profondeurSynchro(2400, true), 365);
});
