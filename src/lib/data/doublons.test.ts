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
