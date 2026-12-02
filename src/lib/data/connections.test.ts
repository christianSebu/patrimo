import { test } from "node:test";
import assert from "node:assert/strict";
import { choisirCompteExistant } from "./connections";

const cm = { id: "cm" };

test("carte et compte courant de même IBAN : deux comptes distincts, jamais le même écrasé", () => {
  const lies = new Set<string>();
  // Compte courant reçu en premier : rattaché au compte existant par IBAN.
  const courant = choisirCompteExistant(null, cm, false, lies);
  assert.equal(courant, cm);
  lies.add(cm.id);
  // Carte reçue ensuite, même IBAN : pas de rattachement par IBAN → nouveau compte.
  assert.equal(choisirCompteExistant(null, cm, true, lies), null);
});

test("identifiant bancaire déjà connu : prioritaire, même pour une carte", () => {
  assert.equal(choisirCompteExistant(cm, null, true, new Set()), cm);
});

test("un compte Patrimo déjà rattaché dans la session n'est pas réutilisé", () => {
  assert.equal(choisirCompteExistant(null, cm, false, new Set(["cm"])), null);
});
