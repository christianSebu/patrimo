import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_CODES_FAUX, codesFauxBloquent } from "./limite-debit";

test("2FA : 5 codes faux en 15 minutes bloquent l'étape du code", () => {
  assert.equal(MAX_CODES_FAUX, 5);
  assert.equal(codesFauxBloquent(4), false);
  assert.equal(codesFauxBloquent(5), true);
});
