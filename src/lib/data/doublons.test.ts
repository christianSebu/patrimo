import { test } from "node:test";
import assert from "node:assert/strict";
import { memeLibelle, normaliserLibelle } from "./doublons";

test("normaliserLibelle : majuscules, espaces réduits, référence retirée", () => {
  assert.equal(normaliserLibelle("  Vir Sepa  compte   Epargne Réf : SCT123456 "), "VIR SEPA COMPTE EPARGNE");
});

test("espaces en trop : même opération", () => {
  assert.ok(memeLibelle("CARTE 01/12/26 BOULANGERIE 2 CB*1111", "CARTE 01/12/26 BOULANGERIE   2 CB*1111"));
});

test("libellé provisoire puis définitif : même opération", () => {
  const paires: [string, string][] = [
    ["VIR SEPA compte Epargne", "VIR SEPA compte Epargne Virement depuis Ma Banque Réf : SCT400000000000000000000001"],
    ["VIR Versement Plan d'Epargne", "VIR Versement Plan d'Epargne DUPONT JEAN Réf : SCT400000000000000000000002"],
    ["PRLV SEPA ASSUREUR VIE", "PRLV SEPA ASSUREUR VIE Contrat 12345678 - .000000000/0000/12345 678"],
    ["*FRAIS OFFRE METAL 11/2026", "*FRAIS OFFRE METAL 11/2026 COTISATION MENSUELLE OFFRE METAL"],
  ];
  for (const [court, long] of paires) assert.ok(memeLibelle(court, long), `${court} / ${long}`);
});

test("commerçants différents : pas fusionnés", () => {
  assert.equal(memeLibelle("CARTE 01/12/26 A BIENTOT", "CARTE 01/12/26 BOULANGERIE"), false);
});

test("préfixe générique de moins de 15 caractères : pas fusionné", () => {
  assert.equal(memeLibelle("VIR INST", "VIR INST WERO DUPONT J"), false);
});

import { couplesDoublons, type LigneDoublon } from "./doublons";

const ligne = (id: string, label: string, o: Partial<LigneDoublon> = {}): LigneDoublon => ({
  id, accountId: "c1", bookingDate: new Date("2026-12-02"), amount: -200, label, categoryId: null, miseDeCote: false, ...o,
});

test("couplesDoublons : garde le libellé définitif (le plus long)", () => {
  const r = couplesDoublons([ligne("a", "VIR SEPA compte Epargne"), ligne("b", "VIR SEPA compte Epargne Virement depuis Ma Banque Réf : SCT1")]);
  assert.deepEqual(r.map((c) => [c.garder.id, c.retirer.id]), [["b", "a"]]);
});

test("couplesDoublons : libellés strictement identiques jamais touchés (achats répétés)", () => {
  assert.deepEqual(couplesDoublons([ligne("a", "UBER EATS HELP.UBER.COM"), ligne("b", "UBER EATS HELP.UBER.COM")]), []);
});

test("couplesDoublons : autre compte, autre jour ou autre montant → pas un doublon", () => {
  const base = ligne("a", "VIR SEPA compte Epargne");
  const long = "VIR SEPA compte Epargne Virement depuis Ma Banque";
  assert.deepEqual(couplesDoublons([base, ligne("b", long, { accountId: "c2" })]), []);
  assert.deepEqual(couplesDoublons([base, ligne("b", long, { bookingDate: new Date("2026-12-03") })]), []);
  assert.deepEqual(couplesDoublons([base, ligne("b", long, { amount: -201 })]), []);
});

test("couplesDoublons : la ligne mise de côté (doublon neutralisé à la main) est celle retirée", () => {
  const r = couplesDoublons([ligne("a", "PRLV SEPA ASSUREUR VIE"), ligne("b", "PRLV SEPA ASSUREUR VIE Contrat 12345678", { miseDeCote: true })]);
  assert.deepEqual(r.map((c) => [c.garder.id, c.retirer.id]), [["a", "b"]]);
});

test("couplesDoublons : catégorie de la ligne retirée reportée si la gardée n'en a pas", () => {
  const r = couplesDoublons([ligne("a", "PRLV SEPA ASSUREUR VIE", { categoryId: "assurance" }), ligne("b", "PRLV SEPA ASSUREUR VIE Contrat 12345678")]);
  assert.equal(r[0].garder.id, "b");
  assert.equal(r[0].categorieAReporter, "assurance");
});

test("couplesDoublons : trois lignes (deux achats + une variante) → une seule retirée", () => {
  const r = couplesDoublons([ligne("a", "CARTE BOULANGERIE CB*1111"), ligne("b", "CARTE BOULANGERIE CB*1111"), ligne("c", "CARTE BOULANGERIE   CB*1111")]);
  assert.equal(r.length, 1);
});
