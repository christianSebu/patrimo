import { test } from "node:test";
import assert from "node:assert/strict";
import { lireCookie } from "./defi-cookie";

test("lireCookie : valeur d'un cookie dans l'en-tête, null sinon", () => {
  assert.equal(lireCookie("a=1; patrimo-webauthn-defi=abc_DEF-123; b=2", "patrimo-webauthn-defi"), "abc_DEF-123");
  assert.equal(lireCookie("a=1", "patrimo-webauthn-defi"), null);
  assert.equal(lireCookie(null, "patrimo-webauthn-defi"), null);
});
