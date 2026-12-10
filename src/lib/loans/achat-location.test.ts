import { test } from "node:test";
import assert from "node:assert/strict";
import { anneeRentable, comparerAchatLocation, tauxEndettement, type EntreeAchatLocation } from "./achat-location";

const base: EntreeAchatLocation = {
  prix: 300_000, apport: 40_000, frais: 25_000, taux: 3.5, dureeMois: 300, assurance: 0.3,
  loyer: 1_100, chargesProprietaire: 2_400,
  hausseprix: 1, rendementEpargne: 4, hausseLoyers: 1.5, fraisRevente: 5,
};

test("taux à 0 %, sans charges ni hausse : achat = valeur nette de revente au terme", () => {
  const e = { ...base, taux: 0, assurance: 0, prix: 120_000, frais: 0, apport: 0, dureeMois: 120, loyer: 0, chargesProprietaire: 0, hausseprix: 0, rendementEpargne: 0, hausseLoyers: 0 };
  const lignes = comparerAchatLocation(e, 10);
  assert.equal(lignes[9].acheter, 114_000); // 120 000 × 95 %, prêt remboursé
  assert.equal(lignes[9].louer, 120_000); // 1 000 €/mois mis de côté pendant 120 mois
  assert.equal(lignes[4].acheter, 114_000 - 60_000); // capital restant dû à mi-parcours
});

test("apport nul : le locataire part de zéro", () => {
  const e = { ...base, apport: 0, rendementEpargne: 0, hausseLoyers: 0 };
  const [an1] = comparerAchatLocation(e, 1);
  const mensualite = comparerAchatLocation(e, 1)[0].mensualite;
  assert.ok(Math.abs(an1.louer - 12 * (mensualite + 200 - 1_100)) < 0.01);
});

test("loyer supérieur au coût du propriétaire : l'épargne du locataire baisse, acheter gagne tôt", () => {
  const e = { ...base, loyer: 3_000 };
  const lignes = comparerAchatLocation(e, 25);
  assert.ok(lignes[0].louer < base.apport);
  assert.ok((anneeRentable(lignes, 25) ?? 99) <= 3);
});

test("durée de comparaison plus courte que le prêt : capital restant dû déduit", () => {
  const [, , an3] = comparerAchatLocation(base, 3);
  const valeur = 300_000 * 1.01 ** 3 * 0.95;
  assert.ok(an3.acheter < valeur - 200_000);
  assert.equal(an3.ecart, Math.round((an3.acheter - an3.louer) * 100) / 100);
});

test("aucun seuil de rentabilité : null", () => {
  const e = { ...base, loyer: 400, hausseprix: -1 };
  assert.equal(anneeRentable(comparerAchatLocation(e, 25), 25), null);
});

test("taux d'endettement, assurance comprise", () => {
  assert.equal(tauxEndettement(1_400, 300, 5_000), 34);
  assert.equal(tauxEndettement(1_400, 300, 0), null);
});
