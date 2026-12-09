import { test } from "node:test";
import assert from "node:assert/strict";
import { validerSociete } from "./societes";

test("validerSociete : nom vide ou espaces refusé", () => {
  assert.equal(validerSociete({ nom: "   ", forme: "SCI" }).ok, false);
});

test("validerSociete : forme Personnel ou inconnue refusée", () => {
  assert.equal(validerSociete({ nom: "X", forme: "PERSONNEL" }).ok, false);
  assert.equal(validerSociete({ nom: "X", forme: "XYZ" }).ok, false);
});

test("validerSociete : nom trop long refusé", () => {
  assert.equal(validerSociete({ nom: "a".repeat(81), forme: "SCI" }).ok, false);
});

test("validerSociete : valide, nom sans espaces autour", () => {
  assert.deepEqual(validerSociete({ nom: "  Les Tilleuls ", forme: "SCI" }), { ok: true, nom: "Les Tilleuls", forme: "SCI" });
});
