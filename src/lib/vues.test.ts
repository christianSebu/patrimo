import { test } from "node:test";
import assert from "node:assert/strict";
import { libelleVue, lireVue, optionsVues } from "./vues";

test("lireVue : Consolidé, Personnel ou Professionnel, sinon la vue par défaut", () => {
  assert.equal(lireVue("PERSONNEL"), "PERSONNEL");
  assert.equal(lireVue("PROFESSIONNEL"), "PROFESSIONNEL");
  assert.equal(lireVue("SOCIETE:s1"), "CONSOLIDE");
  assert.equal(lireVue(undefined), "CONSOLIDE");
  assert.equal(lireVue(undefined, "PERSONNEL"), "PERSONNEL");
});

test("optionsVues : les trois vues d'origine", () => {
  assert.deepEqual(optionsVues().map((o) => o.libelle), ["Consolidé", "Personnel", "Professionnel"]);
});

test("libelleVue : libellé d'une vue enregistrée", () => {
  assert.equal(libelleVue("PROFESSIONNEL"), "Professionnel");
  assert.equal(libelleVue("autre"), "autre");
});
