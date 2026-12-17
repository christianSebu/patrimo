import { test } from "node:test";
import assert from "node:assert/strict";
import { alertePrecaution, compteDansEpargnePrecaution, couverturePrecaution, depensesMensuellesMoyennes } from "./epargne-precaution";

test("12 000 € de liquidités et 2 000 € de dépenses mensuelles → 6 mois, objectif atteint", () => {
  assert.deepEqual(couverturePrecaution(12_000, 2_000, 6), { mois: 6, objectifEuros: 12_000, ecart: 0 });
});

test("sous l'objectif : écart négatif = ce qu'il manque", () => {
  assert.deepEqual(couverturePrecaution(9_000, 2_000, 6), { mois: 4.5, objectifEuros: 12_000, ecart: -3_000 });
});

test("sans dépenses, pas de couverture calculable", () => {
  assert.equal(couverturePrecaution(5_000, 0, 6), null);
});

test("un PEL est exclu par défaut et peut être inclus ; un livret peut être exclu", () => {
  assert.equal(compteDansEpargnePrecaution("PEL", null), false);
  assert.equal(compteDansEpargnePrecaution("PEL", true), true);
  assert.equal(compteDansEpargnePrecaution("LIVRET_A", null), true);
  assert.equal(compteDansEpargnePrecaution("LIVRET_A", false), false);
  assert.equal(compteDansEpargnePrecaution("COMPTE_COURANT", null), true);
});

test("moyenne sur les mois qui ont des données, jamais plus de 6", () => {
  assert.equal(depensesMensuellesMoyennes(6_000, 3), 2_000);
  assert.equal(depensesMensuellesMoyennes(12_000, 6), 2_000);
  assert.equal(depensesMensuellesMoyennes(1_000, 0), 0);
});

test("alerte seulement sous l'objectif, une clé par vue et par mois", () => {
  assert.equal(alertePrecaution("PERSONNEL", "2026-12", couverturePrecaution(12_000, 2_000, 6), 6), null);
  const alerte = alertePrecaution("PERSONNEL", "2026-12", couverturePrecaution(9_000, 2_000, 6), 6);
  assert.equal(alerte?.cle, "precaution:PERSONNEL:2026-12");
  assert.match(alerte!.corps, /4,5 mois/);
  assert.equal(alertePrecaution("PERSONNEL", "2026-12", null, 6), null);
});
