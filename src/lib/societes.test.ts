import { test } from "node:test";
import assert from "node:assert/strict";
import { estSociete, libelleDetenteur, trierDetenteurs } from "./societes";

test("libellé : forme et nom pour une société, « Personnel » sinon", () => {
  assert.equal(libelleDetenteur({ name: "Les Tilleuls", type: "SCI" }), "SCI — Les Tilleuls");
  assert.equal(libelleDetenteur({ name: "Personnel", type: "PERSONNEL" }), "Personnel");
  assert.equal(libelleDetenteur({ name: "Atelier", type: "AUTRE" }), "Autre — Atelier");
});

test("tri : Personnel d'abord, puis par forme, puis par nom", () => {
  const l = trierDetenteurs([
    { name: "Mon Conseil", type: "EURL" as const },
    { name: "Les Tilleuls", type: "SCI" as const },
    { name: "Personnel", type: "PERSONNEL" as const },
    { name: "Azur", type: "SCI" as const },
  ]);
  assert.deepEqual(l.map((o) => o.name), ["Personnel", "Azur", "Les Tilleuls", "Mon Conseil"]);
});

test("estSociete : tout sauf Personnel", () => {
  assert.equal(estSociete("PERSONNEL"), false);
  assert.equal(estSociete("SASU"), true);
});
