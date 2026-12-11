import { test } from "node:test";
import assert from "node:assert/strict";
import { REGLES_FRAIS_BANCAIRES } from "./frais-bancaires";

// Même comparaison que matchTransaction : expression régulière insensible à la casse, la plus prioritaire d'abord.
const categorie = (libelle: string) =>
  [...REGLES_FRAIS_BANCAIRES].sort((a, b) => b.priority - a.priority).find((r) => new RegExp(r.pattern, "i").test(libelle))?.categoryName ?? null;

test("frais bancaires reconnus et rangés par type", () => {
  assert.equal(categorie("COTISATION CARTE VISA"), "Cotisations bancaires");
  assert.equal(categorie("F COTIS EUROCOMPTE SERENITE"), "Cotisations bancaires");
  assert.equal(categorie("*FRAIS OFFRE METAL COTISATION MENSUELLE OFFRE METAL"), "Cotisations bancaires");
  assert.equal(categorie("COMMISSION D'INTERVENTION"), "Commissions bancaires");
  assert.equal(categorie("FRAIS TENUE DE COMPTE"), "Commissions bancaires");
  assert.equal(categorie("AGIOS DU TRIMESTRE"), "Agios");
  assert.equal(categorie("INTERETS DEBITEURS 3T"), "Agios");
  assert.equal(categorie("FRAIS PAIEMENT HORS ZONE EURO"), "Frais à l'étranger");
  assert.equal(categorie("COMMISSION SUR PAIEMENT ETRANGER"), "Frais à l'étranger");
});

test("ce qui n'est pas un frais bancaire n'est pas attrapé", () => {
  assert.equal(categorie("FRAIS DE PORT AMAZON"), null);
  assert.equal(categorie("COTISATION ASSOCIATION SPORTIVE"), null);
  assert.equal(categorie("CARTE 12/11 CARREFOUR"), null);
});
