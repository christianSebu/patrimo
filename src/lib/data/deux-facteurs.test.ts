import { test } from "node:test";
import assert from "node:assert/strict";
import { exigeSecondFacteur, indexCodeSecours } from "./deux-facteurs";
import { empreinteCodeSecours } from "@/lib/totp";

test("exigeSecondFacteur : seulement une 2FA confirmée", () => {
  assert.equal(exigeSecondFacteur({ totpActif: false, totpSecret: "en-attente" }), false);
  assert.equal(exigeSecondFacteur({ totpActif: true, totpSecret: "x" }), true);
  assert.equal(exigeSecondFacteur({ totpActif: true, totpSecret: null }), false);
});

test("indexCodeSecours : retrouve le code malgré tirets, espaces et minuscules", () => {
  const empreintes = [empreinteCodeSecours("AAAA111111"), empreinteCodeSecours("BBBB222222")];
  assert.equal(indexCodeSecours("bbbb-222 222", empreintes), 1);
  assert.equal(indexCodeSecours("CCCC333333", empreintes), -1);
});
