import { test } from "node:test";
import assert from "node:assert/strict";
import { carteParEnveloppe, carteParSecteur, couleurVariation, disposer, PALETTE_VARIATION, type LignePlacement } from "./carte-placements";

const l = (o: Partial<LignePlacement>): LignePlacement => ({
  enveloppe: "PEA",
  label: "x",
  valeur: 100,
  variationJour: null,
  cours: null,
  pru: null,
  isin: null,
  ...o,
});

test("regroupe par enveloppe, plus grosse d'abord, lignes à 0 € écartées", () => {
  const carte = carteParEnveloppe(
    [l({ enveloppe: "PEA", label: "a", valeur: 50 }), l({ enveloppe: "AV", label: "b", valeur: 300 }), l({ enveloppe: "PEA", label: "c", valeur: 80 }), l({ label: "vide", valeur: 0 })],
    "jour"
  );
  assert.deepEqual(carte.map((g) => g.name), ["AV", "PEA"]);
  assert.deepEqual(carte[1].children.map((c) => c.name), ["c", "a"]);
});

test("couleur : variation du jour, ou plus-value depuis l'achat (inconnue sans PRU)", () => {
  const ligne = l({ variationJour: -1.5, cours: 110, pru: 100 });
  assert.equal(carteParEnveloppe([ligne], "jour")[0].children[0].variation, -1.5);
  assert.equal(carteParEnveloppe([ligne], "achat")[0].children[0].variation, 10);
  assert.equal(carteParEnveloppe([l({ cours: 110 })], "achat")[0].children[0].variation, null);
});

test("disposition : aires proportionnelles aux valeurs, cases dans la zone, sans chevauchement", () => {
  const valeurs = [6, 6, 4, 3, 2, 2, 1];
  const zone = { x: 0, y: 0, w: 6, h: 4 };
  const cases = disposer(valeurs, zone);
  cases.forEach((c, i) => {
    assert.ok(Math.abs(c.w * c.h - valeurs[i]) < 1e-9);
    assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= 6 + 1e-9 && c.y + c.h <= 4 + 1e-9);
  });
  for (let i = 0; i < cases.length; i++)
    for (let j = i + 1; j < cases.length; j++) {
      const a = cases[i], b = cases[j];
      const recouvre = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-9;
      assert.ok(!recouvre, `cases ${i} et ${j} se chevauchent`);
    }
});

test("disposition : rien à placer, ou total nul", () => {
  assert.deepEqual(disposer([], { x: 0, y: 0, w: 1, h: 1 }), []);
  assert.deepEqual(disposer([0], { x: 0, y: 0, w: 1, h: 1 }), [{ x: 0, y: 0, w: 0, h: 0 }]);
});

test("carte d'un indice : par secteur, plus gros secteur d'abord, sociétés sans capitalisation écartées", () => {
  const carte = carteParSecteur([
    { ticker: "OR", symbole: "EURONEXT:OR", nom: "L'Oréal", secteur: "Consommation", capitalisation: 246e9, variation: 1.46 },
    { ticker: "MC", symbole: "EURONEXT:MC", nom: "LVMH", secteur: "Consommation", capitalisation: 300e9, variation: -0.5 },
    { ticker: "SU", symbole: null, nom: "Schneider", secteur: "Industrie", capitalisation: 130e9, variation: null },
    { ticker: "X", symbole: null, nom: "Sans cap", secteur: null, capitalisation: null, variation: 1 },
  ]);
  assert.deepEqual(carte.map((g) => g.name), ["Consommation", "Industrie"]);
  assert.deepEqual(carte[0].children.map((c) => [c.name, c.enveloppe, c.variation]), [
    ["MC", "LVMH", -0.5],
    ["OR", "L'Oréal", 1.46],
  ]);
});

test("carte d'un indice : code chiffré (Tokyo) remplacé par le nom de la société", () => {
  const [g] = carteParSecteur([{ ticker: "8306", symbole: "TSE:8306", nom: "Mitsubishi UFJ", secteur: "Finance", capitalisation: 1e11, variation: -2.5 }]);
  assert.equal(g.children[0].name, "Mitsubishi UFJ");
});

test("couleur façon TradingView : paliers francs, rouge dès qu'on baisse, gris seulement autour de 0", () => {
  // Échelle 3 % : paliers à 1 % et 2 % (un tiers et deux tiers de l'échelle) et 3 %.
  assert.equal(couleurVariation(-0.4, 3).fond, PALETTE_VARIATION.baisse[0]);
  assert.equal(couleurVariation(-1.2, 3).fond, PALETTE_VARIATION.baisse[1]);
  assert.equal(couleurVariation(-2.5, 3).fond, PALETTE_VARIATION.baisse[2]);
  assert.equal(couleurVariation(-7.8, 3).fond, PALETTE_VARIATION.baisse[3]);
  assert.equal(couleurVariation(1.3, 3).fond, PALETTE_VARIATION.hausse[1]);
  assert.equal(couleurVariation(0.02, 3).fond, "var(--color-muted)");
  assert.equal(couleurVariation(null, 3).fond, "var(--color-muted)");
  // Texte blanc sur les couleurs franches, couleur du thème sur le gris.
  assert.equal(couleurVariation(-2.5, 3).texte, "#ffffff");
  assert.equal(couleurVariation(null, 3).texte, "var(--color-foreground)");
});

test("liens : fiche Boursorama par ISIN, page TradingView par symbole, rien sans identifiant", () => {
  const placements = carteParEnveloppe([l({ label: "a", isin: "FR0000121014" }), l({ label: "b", valeur: 50 })], "jour");
  assert.deepEqual(placements[0].children.map((c) => c.lien), ["https://www.boursorama.com/recherche/?query=FR0000121014", null]);
  const indice = carteParSecteur([
    { ticker: "MC", symbole: "EURONEXT:MC", nom: "LVMH", secteur: "Conso", capitalisation: 3e11, variation: 0 },
    { ticker: "Z", symbole: null, nom: "Z", secteur: "Conso", capitalisation: 1e9, variation: 0 },
  ]);
  assert.deepEqual(indice[0].children.map((c) => c.lien), ["https://www.tradingview.com/symbols/EURONEXT-MC/", null]);
});
