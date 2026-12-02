import { test } from "node:test";
import assert from "node:assert/strict";
import { coutFrais, fraisPonderes, projeter } from "./projection";

test("#34 : contrat à 0,85 % sur 50 000 € → 425 €/an, manque à gagner composé sur 20 ans", () => {
  const c = coutFrais(50_000, 0.85, 5, 20);
  assert.equal(c.annuel, 425);
  // 50 000 × (1,05^20 − 1,0415^20) ≈ 19 905 € : plus du double de 20 × 425 €.
  assert.ok(c.cumule > 2 * 20 * 425 && Math.abs(c.cumule - 19905) < 1, String(c.cumule));
  assert.deepEqual(coutFrais(50_000, 0, 5, 20), { annuel: 0, cumule: 0 });
});

test("#34 : frais moyens pondérés par la valeur (contrat sans frais renseignés = 0 %)", () => {
  assert.equal(fraisPonderes([{ valeur: 30_000, fraisPct: 0.6 }, { valeur: 10_000, fraisPct: null }]), 0.45);
  assert.equal(fraisPonderes([]), 0);
});

const depart = { placements: 10_000, liquidites: 5_000, immobilier: 200_000, autres: 0 };

test("#32 : sans épargne, rendement ni crédit, le patrimoine reste constant", () => {
  const p = projeter(depart, { annees: 10, epargneMensuelle: 0, rendementPlacements: 0, fraisPlacements: 0, rendementImmobilier: 0 }, []);
  assert.equal(p.length, 11);
  assert.ok(p.every((x) => x.net === 215_000));
});

test("#32 : épargne ajoutée chaque année, rendement net de frais, dettes des échéanciers", () => {
  const p = projeter(
    depart,
    { annees: 2, epargneMensuelle: 100, rendementPlacements: 5, fraisPlacements: 1, rendementImmobilier: 0 },
    [150_000, 140_000] // CRD aujourd'hui puis dans 1 an ; remboursé ensuite
  );
  assert.equal(p[1].placements, 10_000 * 1.04 + 1200); // 11 600
  assert.equal(p[1].net, 11_600 + 5_000 + 200_000 - 140_000);
  assert.equal(p[2].dettes, 0);
});
