import { test } from "node:test";
import assert from "node:assert/strict";
import { detecterReglages, lireDate, lireMontant } from "./reglages";
import { releve } from "./fixtures";


test("relevé avec préambule : en-tête et colonnes débit/crédit trouvés", () => {
  const { reglages, entetes } = detecterReglages(releve);
  assert.equal(reglages.lignesIgnorees, 3);
  assert.deepEqual(entetes, ["Date", "Libellé", "Débit", "Crédit", "Solde"]);
  assert.equal(reglages.colDate, 0);
  assert.equal(reglages.colLibelle, 1);
  assert.deepEqual(reglages.montant, { mode: "debitCredit", colDebit: 2, colCredit: 3 });
  assert.equal(reglages.colSolde, 4);
  assert.equal(reglages.formatDate, "JJ/MM/AAAA");
});

test("relevé anglais à colonne unique de montant, dates ISO", () => {
  const { reglages } = detecterReglages("Booking date,Description,Amount\n2026-11-03,CARD,-12.50\n2026-11-04,SALARY,2000.00\n");
  assert.deepEqual(reglages.montant, { mode: "signe", col: 2 });
  assert.equal(reglages.colSolde, null);
  assert.equal(reglages.formatDate, "AAAA-MM-JJ");
  assert.equal(reglages.separateur, ",");
});

test("montant : formats français et anglais", () => {
  assert.equal(lireMontant("1 234,56 €"), 1234.56);
  assert.equal(lireMontant("1 234,56"), 1234.56);
  assert.equal(lireMontant("-1,234.56"), -1234.56);
  assert.equal(lireMontant("+12"), 12);
  assert.equal(lireMontant("12,5"), 12.5);
  assert.equal(lireMontant(""), null);
  assert.equal(lireMontant("abc"), null);
});

test("date ISO, date à deux chiffres, date impossible", () => {
  assert.deepEqual(lireDate("2026-11-03", "AAAA-MM-JJ"), new Date(Date.UTC(2026, 10, 3)));
  assert.deepEqual(lireDate("03/11/26", "JJ/MM/AA"), new Date(Date.UTC(2026, 10, 3)));
  assert.deepEqual(lireDate("03.11.2026", "JJ.MM.AAAA"), new Date(Date.UTC(2026, 10, 3)));
  assert.equal(lireDate("31/02/2026", "JJ/MM/AAAA"), null);
  assert.equal(lireDate("2026-11-03", "JJ/MM/AAAA"), null);
});

import { validerReglages } from "./reglages";

test("validerReglages : accepte des réglages détectés, refuse le reste", () => {
  const { reglages } = detecterReglages(releve);
  assert.deepEqual(validerReglages(JSON.parse(JSON.stringify(reglages))), reglages);
  assert.equal(validerReglages({ ...reglages, separateur: "|" }), null);
  assert.equal(validerReglages({ ...reglages, colDate: -1 }), null);
  assert.equal(validerReglages({ ...reglages, formatDate: "MM/JJ/AAAA" }), null);
  assert.equal(validerReglages({ ...reglages, montant: { mode: "autre" } }), null);
  assert.equal(validerReglages(null), null);
});
