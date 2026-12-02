import { test } from "node:test";
import assert from "node:assert/strict";
import { performanceLigne, performanceEnveloppe } from "./performance";

test("plus-value d'une ligne : 1 757,679 parts, PRU 5,21 €, cours 5,11 €", () => {
  // Cas réel du PER Boursobank (relevé du 02/12/2026). Boursobank affiche
  // −174,01 € : son PRU exact (5,2090) est arrondi à 5,21 € sur le relevé.
  const p = performanceLigne({ quantity: 1757.679, unitValue: 5.11, averageCost: 5.21 });
  assert.deepEqual(p, { investi: 9157.51, valeur: 8981.74, plusValue: -175.77, pourcent: -1.92 });
});

test("sans PRU, sans quantité ou sans cours : aucune plus-value inventée", () => {
  assert.equal(performanceLigne({ quantity: 10, unitValue: 100, averageCost: null }), null);
  assert.equal(performanceLigne({ quantity: null, unitValue: 100, averageCost: 90 }), null);
  assert.equal(performanceLigne({ quantity: 10, unitValue: null, averageCost: 90 }), null);
});

test("enveloppe : somme des lignes avec PRU, lignes sans PRU comptées à part", () => {
  const e = performanceEnveloppe([
    { quantity: 10, unitValue: 110, averageCost: 100 },
    { quantity: 5, unitValue: 80, averageCost: 100 },
    { quantity: 3, unitValue: 50, averageCost: null },
  ]);
  assert.deepEqual(e, { investi: 1500, valeur: 1500, plusValue: 0, pourcent: 0, lignesSansPru: 1 });
});
