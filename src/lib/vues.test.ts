import { test } from "node:test";
import assert from "node:assert/strict";
import { libelleVue, lireVue, optionsVues, type SocieteVue } from "./vues";

const s1: SocieteVue = { id: "s1", name: "Les Tilleuls", type: "SCI" };
const s2: SocieteVue = { id: "s2", name: "Mon Conseil", type: "EURL" };

test("lireVue : vues fixes, société connue, sinon Consolidé", () => {
  assert.equal(lireVue("PERSONNEL", [s1]), "PERSONNEL");
  assert.equal(lireVue("PROFESSIONNEL", [s1]), "PROFESSIONNEL");
  assert.equal(lireVue("SOCIETE:s1", [s1]), "SOCIETE:s1");
  assert.equal(lireVue("SOCIETE:inconnu", [s1]), "CONSOLIDE");
  assert.equal(lireVue("SOCIETE:", [s1]), "CONSOLIDE");
  assert.equal(lireVue("n'importe quoi", [s1]), "CONSOLIDE");
  assert.equal(lireVue(undefined, []), "CONSOLIDE");
});

test("lireVue : le détenteur Personnel n'est jamais une vue société", () => {
  assert.equal(lireVue("SOCIETE:p", [{ id: "p", name: "Personnel", type: "PERSONNEL" }]), "CONSOLIDE");
});

test("optionsVues : fixes puis une par société, triées par forme puis nom", () => {
  assert.deepEqual(
    optionsVues([s2, s1]).map((o) => [o.valeur, o.libelle]),
    [
      ["CONSOLIDE", "Consolidé"],
      ["PERSONNEL", "Personnel"],
      ["PROFESSIONNEL", "Professionnel"],
      ["SOCIETE:s1", "SCI — Les Tilleuls"],
      ["SOCIETE:s2", "EURL — Mon Conseil"],
    ]
  );
});

test("optionsVues : sans société, pas d'entrée Professionnel", () => {
  assert.deepEqual(optionsVues([]).map((o) => o.valeur), ["CONSOLIDE", "PERSONNEL"]);
});

test("libelleVue : vue fixe ou nom de la société", () => {
  assert.equal(libelleVue("SOCIETE:s2", [s1, s2]), "EURL — Mon Conseil");
  assert.equal(libelleVue("PROFESSIONNEL", []), "Professionnel");
  assert.equal(libelleVue("SOCIETE:x", []), "Société supprimée");
});

test("lireVue : vue par défaut choisie par la page (projection : Personnel)", () => {
  assert.equal(lireVue(undefined, [], "PERSONNEL"), "PERSONNEL");
  assert.equal(lireVue("SOCIETE:inconnu", [], "PERSONNEL"), "PERSONNEL");
});
