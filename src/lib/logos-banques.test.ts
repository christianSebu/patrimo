import { test } from "node:test";
import assert from "node:assert/strict";
import { logoPour } from "./logos-banques";

const connues = [
  { name: "Crédit Mutuel", logoUrl: "https://cdn.exemple/cm.png" },
  { name: "Crédit Mutuel de Bretagne", logoUrl: "https://cdn.exemple/cmb.png" },
  { name: "Trade Republic", logoUrl: "https://cdn.exemple/tr.png" },
  { name: "BoursoBank", logoUrl: "https://cdn.exemple/bourso.png" },
];

test("même nom, casse, accents, espaces et tirets ignorés", () => {
  assert.equal(logoPour("credit mutuel", connues), "https://cdn.exemple/cm.png");
  assert.equal(logoPour("Trade-Republic", connues), "https://cdn.exemple/tr.png");
  assert.equal(logoPour("Boursobank", connues), "https://cdn.exemple/bourso.png");
});

test("nom court saisi à la main : une banque connue qui commence par ce nom", () => {
  assert.equal(logoPour("Crédit Mutuel de", connues), "https://cdn.exemple/cmb.png");
});

test("inconnu ou trop court : pas de logo", () => {
  assert.equal(logoPour("Wallet crypto", connues), null);
  assert.equal(logoPour("CM", connues), null);
  assert.equal(logoPour("", connues), null);
});

test("ancien nom chez Enable Banking : BoursoBank → Boursorama Banque", () => {
  assert.equal(logoPour("BoursoBank", [{ name: "Boursorama Banque", logoUrl: "https://cdn.exemple/b.png" }]), "https://cdn.exemple/b.png");
});
