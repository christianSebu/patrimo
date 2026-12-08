import { test } from "node:test";
import assert from "node:assert/strict";
import { convertir } from "./operations";
import { detecterReglages, type Reglages } from "./reglages";
import { releve } from "./fixtures";

const le8dec = new Date(Date.UTC(2026, 11, 8));

test("débit positif importé en négatif, crédit en positif, ligne de solde illisible", () => {
  const { reglages } = detecterReglages(releve);
  const r = convertir(releve, reglages, le8dec);
  assert.deepEqual(r.operations, [
    { bookingDate: new Date(Date.UTC(2026, 10, 3)), amount: -54.2, label: "CARREFOUR" },
    { bookingDate: new Date(Date.UTC(2026, 10, 5)), amount: 2300, label: "VIR SALAIRE" },
  ]);
  assert.deepEqual(r.illisibles.map((i) => i.ligne), [7]);
  assert.deepEqual(r.solde, { date: new Date(Date.UTC(2026, 10, 5)), valeur: 3545.8 });
});

test("débit et crédit remplis sur la même ligne : illisible", () => {
  const texte = "Date;Libellé;Débit;Crédit\n04/11/2026;X;10;10\n";
  const r = convertir(texte, detecterReglages(texte).reglages, le8dec);
  assert.equal(r.operations.length, 0);
  assert.match(r.illisibles[0].raison, /débit et crédit/);
});

test("date future ou avant 1990 : illisible", () => {
  const texte = "Date;Libellé;Montant\n09/12/2026;FUTUR;-1\n31/12/1989;ANCIEN;-1\n";
  const r = convertir(texte, detecterReglages(texte).reglages, le8dec);
  assert.deepEqual(r.illisibles.map((i) => i.ligne), [2, 3]);
});

test("inverser le signe et arrondir au centime", () => {
  const texte = "Date;Libellé;Montant\n03/11/2026;CB;12,505\n";
  const reglages: Reglages = { ...detecterReglages(texte).reglages, inverserSigne: true };
  assert.equal(convertir(texte, reglages, le8dec).operations[0].amount, -12.51);
});

test("libellé vide : illisible ; lignes vides ignorées sans être signalées", () => {
  const texte = "Date;Libellé;Montant\n03/11/2026;;-5\n\n";
  const r = convertir(texte, detecterReglages(texte).reglages, le8dec);
  assert.deepEqual(r.illisibles.map((i) => i.ligne), [2]);
});
