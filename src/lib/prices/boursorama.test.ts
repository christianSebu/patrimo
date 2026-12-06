import { test } from "node:test";
import assert from "node:assert/strict";
import { extraireFraisCourants, extractQuoteHrefs, coteEnEuros, extraireVariation } from "./boursorama";

// Extraits réels des pages Boursorama (02/12/2026), balises comprises.
test("ETF : « Frais de gestion maximum » (Amundi MSCI ACWI)", () => {
  const html = `<li>Réplication <b>Synthétique</b></li><li>Frais d'entrée <span>0 %</span></li>
    <li>Frais de sortie <span>0 %</span></li><li>Frais de gestion maximum <span class="x">0,35&nbsp;%</span></li>`;
  assert.equal(extraireFraisCourants(html), 0.35);
});

test("fonds : « Frais courant dont frais de gestion » prioritaire (Vision US EQ)", () => {
  const html = `<div>Droits d'entrée * <span>3 %</span> Droits de sortie * <span>0 %</span></div>
    <div>Frais courant dont frais de gestion <span>1,51 %</span> <span>1,4 %</span></div>`;
  assert.equal(extraireFraisCourants(html), 1.51);
});

test("page sans frais, ou frais dans un script / commentaire du forum : null", () => {
  assert.equal(extraireFraisCourants(`<p>Frais de notaire</p><script>var x = "Frais de gestion maximum 9 %"</script>`), null);
  assert.equal(extraireFraisCourants(`<p>ils me prennent des frais sur des ventes</p>`), null);
});

// Extraits réels de la recherche Boursorama (04/12/2026).
test("liens de cotation : actions (/cours/…) comme ETF et fonds (/bourse/…/cours/…)", () => {
  const html = `<a href="/cours/1zMBG/">MBG</a><a href="/cours/2aMBG/">MBG</a><a href="/cours/1zMBG/">x</a>
    <a href="/bourse/trackers/cours/1rAIWDA/">IWDA</a><a href="/bourse/actualites/xyz/">news</a>`;
  assert.deepEqual(extractQuoteHrefs(html), ["/cours/1zMBG/", "/cours/2aMBG/", "/bourse/trackers/cours/1rAIWDA/"]);
});

test("cotation en euros : devise affichée à côté du cours, ou titre d'un tracker", () => {
  assert.equal(coteEnEuros(`<title>MERCEDES-BENZ GROUP Cours Action MBG, Cotation Bourse XETRA</title><span class="c-faceplate__price-currency"> EUR</span>`), true);
  assert.equal(coteEnEuros(`<title>AMAZON.COM Cours Action AMZN</title><span class="c-faceplate__price-currency"> USD</span>`), false);
  assert.equal(coteEnEuros(`<title>iShares Core MSCI World - EUR, Cours Tracker IWDA</title>`), true);
});

test("variation du jour : celle de la valeur, la première de la page (les bandeaux d'indices suivent)", () => {
  const html = `<span class="c-instrument c-instrument--variation" data-ist-variation>-1,23%</span>
    <span data-ist-variation>+0,66%</span>`;
  assert.equal(extraireVariation(html), -1.23);
  assert.equal(extraireVariation(`<span data-ist-variation>+0,66%</span>`), 0.66);
  assert.equal(extraireVariation(`<p>rien</p>`), null);
});
