import { test } from "node:test";
import assert from "node:assert/strict";
import { extraireFraisCourants } from "./boursorama";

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
