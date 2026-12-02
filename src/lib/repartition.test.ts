import { test } from "node:test";
import assert from "node:assert/strict";
import { repartirParClasse, bucketParDefaut } from "./account-labels";

const arrondi = (m: Map<string, number>) => Object.fromEntries([...m].map(([k, v]) => [k, Math.round(v * 100) / 100]));

test("compte courant à ligne périmée : compté à sa vraie valeur (cas du compte LMNP)", () => {
  const r = repartirParClasse(4434.34, [{ bucket: "LIQUIDITES", valeur: 3433.53 }], "LIQUIDITES");
  assert.deepEqual(arrondi(r), { LIQUIDITES: 4434.34 });
});

test("compte sans ligne (créé par connexion bancaire) : classe par défaut de son type", () => {
  assert.deepEqual(arrondi(repartirParClasse(500, [], bucketParDefaut("COMPTE_COURANT"))), { LIQUIDITES: 500 });
  assert.deepEqual(arrondi(repartirParClasse(-1293.79, [], bucketParDefaut("COMPTE_COURANT"))), { LIQUIDITES: -1293.79 });
  assert.equal(bucketParDefaut("PER_INDIVIDUEL"), "ACTIONS");
  assert.equal(bucketParDefaut("CRYPTO"), "CRYPTO");
});

test("PEA titres + espèces : répartition des lignes conservée, total = valeur du compte", () => {
  const r = repartirParClasse(13050.71, [{ bucket: "ACTIONS", valeur: 12895.18 }, { bucket: "LIQUIDITES", valeur: 155.53 }], "ACTIONS");
  assert.deepEqual(arrondi(r), { ACTIONS: 12895.18, LIQUIDITES: 155.53 });
});

test("valeur différente du total des lignes : réparti au prorata", () => {
  const r = repartirParClasse(1000, [{ bucket: "ACTIONS", valeur: 600 }, { bucket: "OBLIGATIONS", valeur: 200 }], "ACTIONS");
  assert.deepEqual(arrondi(r), { ACTIONS: 750, OBLIGATIONS: 250 });
  // Lignes à 0 : rien d'exploitable, classe par défaut.
  assert.deepEqual(arrondi(repartirParClasse(80, [{ bucket: "ACTIONS", valeur: 0 }], "LIQUIDITES")), { LIQUIDITES: 80 });
});
