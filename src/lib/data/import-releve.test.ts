import { test } from "node:test";
import assert from "node:assert/strict";
import { preparerImport } from "./import-releve";

const op = (date: string, amount: number, label: string) => ({ bookingDate: new Date(`${date}T00:00:00Z`), amount, label });

test("réimport du même relevé : rien de nouveau", () => {
  const ops = [op("2026-11-03", -54.2, "CARREFOUR"), op("2026-11-05", 2300, "VIR SALAIRE")];
  const r = preparerImport(ops, ops, []);
  assert.equal(r.nouvelles.length, 0);
  assert.equal(r.dejaPresentes, 2);
});

test("relevé chevauchant : seules les nouvelles opérations", () => {
  const r = preparerImport([op("2026-11-05", 2300, "VIR SALAIRE"), op("2026-11-07", -9.9, "NETFLIX")], [op("2026-11-05", 2300, "VIR SALAIRE")], []);
  assert.deepEqual(r.nouvelles.map((o) => o.label), ["NETFLIX"]);
  assert.equal(r.dejaPresentes, 1);
});

test("deux achats identiques le même jour : les deux importés", () => {
  const achat = op("2026-11-03", -3.5, "BOULANGERIE");
  assert.equal(preparerImport([achat, { ...achat }], [], []).nouvelles.length, 2);
});

test("catégorie proposée par les règles", () => {
  const r = preparerImport([op("2026-11-07", -9.9, "PRLV NETFLIX.COM")], [], [{ pattern: "NETFLIX", categoryId: "cat-abo" }]);
  assert.equal(r.nouvelles[0].categoryId, "cat-abo");
});
