import { test } from "node:test";
import assert from "node:assert/strict";
import { fluxBudget, type OperationFlux } from "./flux-budget";

const categories = [
  { id: "rev", name: "Revenus", parentId: null },
  { id: "sal", name: "Salaire", parentId: "rev" },
  { id: "fon", name: "Revenus fonciers", parentId: "rev" },
  { id: "dep", name: "Dépenses", parentId: null },
  { id: "log", name: "Logement", parentId: "dep" },
  { id: "loy", name: "Loyer", parentId: "log" },
  { id: "ene", name: "Énergie", parentId: "log" },
  { id: "ali", name: "Alimentation", parentId: "dep" },
  { id: "epa", name: "Épargne", parentId: null },
  { id: "pea", name: "Versement PEA", parentId: "epa" },
];
const op = (categoryId: string, montant: number, type: OperationFlux["type"]): OperationFlux => ({ categoryId, montant, type });

// Lien lisible : « source → cible : valeur ».
const liens = (f: NonNullable<ReturnType<typeof fluxBudget>>) =>
  f.links.map((l) => `${f.nodes[l.source].name} → ${f.nodes[l.target].name} : ${l.value}`).sort();

test("revenus → total → groupes (+ épargne, reste) → sous-catégories", () => {
  const f = fluxBudget(
    [
      op("sal", 3000, "REVENU"), op("fon", 800, "REVENU"),
      op("loy", -900, "DEPENSE"), op("ene", -100, "DEPENSE"),
      op("ali", -400, "DEPENSE"), op("ali", 50, "DEPENSE"), // remboursement déduit
      op("pea", -500, "EPARGNE"),
    ],
    categories
  )!;
  assert.deepEqual(liens(f), [
    "Logement → Loyer : 900",
    "Logement → Énergie : 100",
    "Revenus → Alimentation : 350",
    "Revenus → Logement : 1000",
    "Revenus → Reste : 1950",
    "Revenus → Épargne : 500",
    "Revenus fonciers → Revenus : 800",
    "Salaire → Revenus : 3000",
  ].sort());
  assert.equal(f.nodes.find((n) => n.name === "Logement")?.role, "depense");
  assert.equal(f.nodes.find((n) => n.name === "Reste")?.role, "reste");
  assert.equal(f.nodes.find((n) => n.name === "Salaire")?.role, "revenu");
});

test("dépenses supérieures aux revenus : déficit à gauche, pas de reste", () => {
  const f = fluxBudget([op("sal", 1000, "REVENU"), op("ali", -1300, "DEPENSE")], categories)!;
  assert.deepEqual(liens(f), ["Déficit → Revenus : 300", "Revenus → Alimentation : 1300", "Salaire → Revenus : 1000"].sort());
  assert.equal(f.nodes.find((n) => n.name === "Déficit")?.role, "deficit");
});

test("catégorie nette négative ou nulle ignorée ; transferts ignorés", () => {
  const f = fluxBudget(
    [op("sal", 1000, "REVENU"), op("ali", -100, "DEPENSE"), op("ali", 100, "DEPENSE"), op("loy", 20, "DEPENSE"), op("x", -999, "TRANSFERT")],
    categories
  )!;
  assert.deepEqual(liens(f), ["Revenus → Reste : 1000", "Salaire → Revenus : 1000"].sort());
});

test("rien sur la période : null", () => {
  assert.equal(fluxBudget([], categories), null);
  assert.equal(fluxBudget([op("x", -10, "TRANSFERT")], categories), null);
});
