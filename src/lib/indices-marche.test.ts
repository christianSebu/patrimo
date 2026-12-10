import { test } from "node:test";
import assert from "node:assert/strict";
import { lireReponseScanner } from "./indices-marche";

test("réponse du service : sociétés lues, lignes mal formées ignorées", () => {
  const json = {
    totalCount: 3,
    data: [
      { s: "EURONEXT:OR", d: ["OR", "L'Oreal S.A.", 246775458148, 1.4654, "Produits de consommation non durables"] },
      { s: "EURONEXT:XX", d: ["XX", "Sans données", null, null, null] },
      { s: "cassé", d: "pas un tableau" },
    ],
  };
  assert.deepEqual(lireReponseScanner(json), [
    { ticker: "OR", symbole: "EURONEXT:OR", nom: "L'Oreal S.A.", capitalisation: 246775458148, variation: 1.4654, secteur: "Produits de consommation non durables" },
    { ticker: "XX", symbole: "EURONEXT:XX", nom: "Sans données", capitalisation: null, variation: null, secteur: null },
  ]);
});

test("réponse inattendue : erreur explicite plutôt qu'une carte vide", () => {
  assert.throws(() => lireReponseScanner({ error: "quota" }), /inattendue/);
});
