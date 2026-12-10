import { test } from "node:test";
import assert from "node:assert/strict";
import { emplacementsPossibles, validerNomCategorie } from "./categories";

const categories = [
  { id: "rev", name: "Revenus", type: "REVENU", parentId: null },
  { id: "sal", name: "Salaire", type: "REVENU", parentId: "rev" },
  { id: "dep", name: "Dépenses", type: "DEPENSE", parentId: null },
  { id: "ali", name: "Alimentation", type: "DEPENSE", parentId: "dep" },
  { id: "res", name: "Restaurants", type: "DEPENSE", parentId: "ali" },
  { id: "epa", name: "Épargne", type: "EPARGNE", parentId: null },
  { id: "pea", name: "Versement PEA", type: "EPARGNE", parentId: "epa" },
  { id: "tra", name: "Transferts internes", type: "TRANSFERT", parentId: null },
] as const;

test("nom : espaces nettoyés, obligatoire, 40 caractères au plus", () => {
  assert.deepEqual(validerNomCategorie("  Animaux   de compagnie ", []), { ok: true, nom: "Animaux de compagnie" });
  assert.equal(validerNomCategorie("   ", []).ok, false);
  assert.equal(validerNomCategorie("x".repeat(41), []).ok, false);
  assert.equal(validerNomCategorie(42, []).ok, false);
});

test("nom : pas deux fois le même au même endroit (casse et accents ignorés)", () => {
  assert.equal(validerNomCategorie("restaurants", ["Restaurants"]).ok, false);
  assert.equal(validerNomCategorie("Energie", ["Énergie"]).ok, false);
  assert.equal(validerNomCategorie("Cantine", ["Restaurants"]).ok, true);
});

test("emplacements : sous Revenus ou Dépenses, ou sous une de leurs catégories ; pas plus profond", () => {
  const ids = emplacementsPossibles([...categories]).map((e) => e.id);
  assert.deepEqual(ids.sort(), ["ali", "dep", "rev", "sal"].sort());
  const ali = emplacementsPossibles([...categories]).find((e) => e.id === "ali");
  assert.deepEqual(ali, { id: "ali", libelle: "Dépenses › Alimentation", type: "DEPENSE" });
});
