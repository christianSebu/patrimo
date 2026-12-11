import { test } from "node:test";
import assert from "node:assert/strict";
import { analyserDiversification, SEUILS_DEFAUT, type EntreeDiversification } from "./diversification";

const entree: EntreeDiversification = {
  comptes: [
    { id: "cc", nom: "Compte courant", etablissement: "Banque A", deposant: "Personnel", type: "COMPTE_COURANT", valeur: 15_000, soldeReel: 15_000, lignes: [] },
    { id: "la", nom: "Livret A", etablissement: "Banque A", deposant: "Personnel", type: "LIVRET_A", valeur: 22_950, soldeReel: 22_950, lignes: [] },
    { id: "lb", nom: "Livret bancaire", etablissement: "Banque A", deposant: "Personnel", type: "LIVRET_BANCAIRE", valeur: 90_000, soldeReel: 90_000, lignes: [] },
    // Compte d'une SCI détenue à 10 % : autre déposant, garanti sur son solde réel.
    { id: "sci", nom: "Compte SCI", etablissement: "Banque A", deposant: "SCI", type: "COMPTE_COURANT_SOCIETE", valeur: 3_000, soldeReel: 30_000, lignes: [] },
    {
      id: "pea", nom: "PEA", etablissement: "Courtier B", deposant: "Personnel", type: "PEA", valeur: 60_000, soldeReel: 60_000,
      lignes: [
        { nom: "ETF Monde", valeur: 50_000, immobilier: false },
        { nom: "Action X", valeur: 10_000, immobilier: false },
      ],
    },
    { id: "av", nom: "Assurance-vie", etablissement: "Assureur C", deposant: "Personnel", type: "ASSURANCE_VIE", valeur: 20_000, soldeReel: 20_000, lignes: [{ nom: "SCPI Y", valeur: 20_000, immobilier: true }] },
  ],
  biens: [{ nom: "Appartement", valeur: 250_000 }],
  autres: [{ nom: "Voiture", valeur: 30_000 }],
};
// Total brut : 15 000 + 22 950 + 90 000 + 3 000 + 60 000 + 20 000 + 250 000 + 30 000 = 490 950

test("total et parts : plus grosse ligne, plus gros bien, établissements", () => {
  const a = analyserDiversification(entree, SEUILS_DEFAUT);
  assert.equal(a.total, 490_950);
  assert.equal(a.plusGrosseLigne?.nom, "ETF Monde");
  assert.equal(a.plusGrosseLigne?.part, 10.18);
  assert.equal(a.plusGrosBien?.nom, "Appartement");
  assert.equal(a.plusGrosBien?.part, 50.92);
  assert.equal(a.plusGrosBien?.depasse, true); // seuil 50 %
  assert.deepEqual(a.etablissements.map((e) => [e.nom, e.valeur]), [["Banque A", 130_950], ["Courtier B", 60_000], ["Assureur C", 20_000]]);
});

test("immobilier (biens + SCPI) et actifs non liquides (biens, autres actifs, SCPI)", () => {
  const a = analyserDiversification(entree, SEUILS_DEFAUT);
  assert.equal(a.immobilier.valeur, 270_000);
  assert.equal(a.immobilier.part, 55);
  assert.equal(a.nonLiquide.valeur, 300_000);
  assert.deepEqual(a.nonLiquide.detail.map((d) => d.nom), ["Appartement", "Voiture", "SCPI Y"]);
});

test("garantie des dépôts : par déposant et par banque, livrets réglementés à part, sur le solde réel", () => {
  const a = analyserDiversification(entree, SEUILS_DEFAUT);
  const perso = a.depots.find((d) => d.deposant === "Personnel" && d.etablissement === "Banque A")!;
  assert.equal(perso.ordinaires, 105_000); // compte courant + livret bancaire
  assert.equal(perso.reglementes, 22_950); // Livret A : plafond distinct
  assert.equal(perso.depasse, true);
  const sci = a.depots.find((d) => d.deposant === "SCI")!;
  assert.equal(sci.ordinaires, 30_000);
  assert.equal(sci.depasse, false);
  // PEA et assurance-vie ne sont pas des dépôts bancaires.
  assert.equal(a.depots.some((d) => d.etablissement !== "Banque A"), false);
});

test("seuils réglables ; patrimoine vide : rien à signaler", () => {
  const a = analyserDiversification(entree, { ...SEUILS_DEFAUT, ligne: 5 });
  assert.equal(a.plusGrosseLigne?.depasse, true);
  const vide = analyserDiversification({ comptes: [], biens: [], autres: [] }, SEUILS_DEFAUT);
  assert.equal(vide.total, 0);
  assert.equal(vide.plusGrosseLigne, null);
  assert.equal(vide.immobilier.part, null);
});

test("plus grosse ligne : seulement les positions (ISIN, crypto), pas la ligne qui représente un livret entier", () => {
  const a = analyserDiversification(
    {
      comptes: [
        { id: "l", nom: "Livret", etablissement: "B", deposant: "P", type: "LIVRET_BANCAIRE", valeur: 80_000, soldeReel: 80_000, lignes: [{ nom: "Livret", valeur: 80_000, immobilier: false, position: false }] },
        { id: "p", nom: "PEA", etablissement: "C", deposant: "P", type: "PEA", valeur: 20_000, soldeReel: 20_000, lignes: [{ nom: "ETF", valeur: 20_000, immobilier: false, position: true }] },
      ],
      biens: [],
      autres: [],
    },
    SEUILS_DEFAUT
  );
  assert.equal(a.plusGrosseLigne?.nom, "ETF");
});

import { repartitionPlacements } from "./diversification";

test("répartition des placements : fonds éclaté par pays et secteur, action par ISIN, crypto à part, inconnu « non renseigné »", () => {
  const r = repartitionPlacements(
    [
      { nom: "ETF Monde", isin: "IE00B4L5Y983", valeur: 10_000, crypto: false },
      { nom: "Action US", isin: "US0378331005", valeur: 2_000, crypto: false },
      { nom: "Bitcoin", isin: "XF000BTC0017", valeur: 1_000, crypto: true },
      { nom: "Fonds introuvable", isin: "LU0000000000", valeur: 3_000, crypto: false },
    ],
    new Map([
      ["IE00B4L5Y983", { statut: "fonds" as const, pays: [{ nom: "États-Unis", part: 70 }, { nom: "Japon", part: 20 }], secteurs: [{ nom: "Technologie", part: 30 }] }],
      ["US0378331005", { statut: "action" as const, pays: [], secteurs: [] }],
    ])
  );
  assert.equal(r.total, 16_000);
  assert.deepEqual(r.pays.map((p) => [p.nom, p.valeur]), [
    ["États-Unis", 9_000],
    ["Japon", 2_000],
    ["Crypto (sans pays)", 1_000],
    ["Autres pays", 1_000],
    ["Non renseigné", 3_000],
  ]);
  assert.deepEqual(r.secteurs.map((s) => [s.nom, s.valeur]), [
    ["Technologie", 3_000],
    ["Crypto", 1_000],
    ["Autres secteurs", 7_000],
    ["Non renseigné", 5_000],
  ]);
  assert.equal(r.pays.find((p) => p.nom === "États-Unis")?.part, 56.25);
  assert.deepEqual(r.nonRenseignes.map((l) => l.nom), ["Fonds introuvable"]);
});

test("répartition des placements : aucun placement → listes vides", () => {
  const r = repartitionPlacements([], new Map());
  assert.equal(r.total, 0);
  assert.deepEqual(r.pays, []);
});
