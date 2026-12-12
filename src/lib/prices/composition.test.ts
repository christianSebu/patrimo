import { test } from "node:test";
import assert from "node:assert/strict";
import { hrefComposition, lireComposition, paysIsin } from "./composition";

// Extrait de la page « Composition » de Boursorama (structure réelle, données raccourcies).
const camembert = (id: string, data: string) =>
  `mergedData = $.extend(true, {}, pieConfig, JSON.parse('{"static":[],"data":{"amChartConfig":{"theme":"light","brs":{"otherCategoryThreshold":0,"categoryField":"name","valueField":"value","id":"${id}"},"fontFamily":"ProximaNova"},"amChartData":${data}}}'));`;
// La page contient littéralement une barre oblique suivie de « u00e9 » ou d'une apostrophe
// (chaîne JavaScript entre apostrophes) : construites ici caractère par caractère.
const BS = String.fromCharCode(92);
const page =
  `<script>${camembert("regional", `[{"name":"Etats-Unis","value":72.05},{"name":"Japon","value":5.68},{"name":"Cor${BS}u00e9e du Sud","value":1.2}]`)}</script>` +
  `<script>${camembert("portfolio", `[{"name":"Actions","value":99.68},{"name":"Liquidit${BS}u00e9s","value":0.32}]`)}</script>` +
  `<script>${camembert("sector", `[{"name":"Technologie","value":27.96},{"name":"Biens d${BS}'équipement","value":10.5}]`)}</script>`;

test("composition : pays, secteurs et types d'actif reconnus par l'identifiant du graphique", () => {
  assert.deepEqual(lireComposition(page), {
    pays: [{ nom: "États-Unis", part: 72.05 }, { nom: "Japon", part: 5.68 }, { nom: "Corée du Sud", part: 1.2 }],
    secteurs: [{ nom: "Technologie", part: 27.96 }, { nom: "Biens d'équipement", part: 10.5 }],
    actifs: [{ nom: "Actions", part: 99.68 }, { nom: "Liquidités", part: 0.32 }],
  });
});

test("composition : page sans graphique (action, page changée) → listes vides", () => {
  assert.deepEqual(lireComposition("<html>rien</html>"), { pays: [], secteurs: [], actifs: [] });
});

test("lien de composition : ETF ou fonds seulement", () => {
  assert.equal(hrefComposition(["/cours/1zAPC/", "/bourse/trackers/cours/1rTWLD/"]), "/bourse/trackers/cours/composition/1rTWLD/");
  assert.equal(hrefComposition(["/bourse/opcvm/cours/0P000171LY/"]), "/bourse/opcvm/cours/composition/0P000171LY/");
  assert.equal(hrefComposition(["/cours/1zAPC/"]), null);
});

test("pays d'une action d'après son ISIN ; inconnu → null", () => {
  assert.equal(paysIsin("US0378331005"), "États-Unis");
  assert.equal(paysIsin("FR0000121014"), "France");
  assert.equal(paysIsin("XF000BTC0017"), null);
});

test("recherche Boursorama sans aucun résultat (page changée) : erreur, jamais classé « action »", async () => {
  const { chargerComposition } = await import("./composition");
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response("<html>rien</html>")) as typeof fetch;
  try {
    await assert.rejects(chargerComposition("IE00B4L5Y983"));
  } finally {
    globalThis.fetch = original;
  }
});
