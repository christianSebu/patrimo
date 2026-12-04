import { test } from "node:test";
import assert from "node:assert/strict";
import { soldesMensuels } from "./historique-compte";

const s = (iso: string, balance: number) => ({ valuationDate: new Date(iso), balance });

test("un point par mois sur 12 mois : dernier solde connu à la date, depuis le premier relevé", () => {
  const points = soldesMensuels(
    [s("2026-03-10", 1000), s("2026-06-30", 1500), s("2026-12-01", 900)],
    new Date("2026-12-04T12:00:00Z")
  );
  // Rien avant le premier relevé (10 mars) : le premier point est celui du 4 avril.
  assert.equal(points.length, 9);
  assert.deepEqual(points.map((p) => p.netWorth), [1000, 1000, 1000, 1500, 1500, 1500, 1500, 1500, 900]);
  assert.equal(points.at(-1)?.month, "déc. 26");
});

test("aucun relevé : aucun point", () => {
  assert.deepEqual(soldesMensuels([], new Date()), []);
});
