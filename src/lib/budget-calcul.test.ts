import { test } from "node:test";
import assert from "node:assert/strict";
import { agregerBudget, debutDuMois, jourParis, periodeBudget, tauxEpargne, ecart, etatPlafond, dateBudgetaire } from "./budget-calcul";
import { inclusDansBudgetParDefaut, estEpargneDePrecaution } from "./account-labels";

type Type = "REVENU" | "DEPENSE" | "EPARGNE" | "TRANSFERT";
const tx = (amount: number, type: Type, categoryId: string, categorie = categoryId) => ({ amount, type, categoryId, categorie });
const iso = (d: Date) => d.toISOString().slice(0, 10);

test("#23 : un remboursement vient en déduction de la dépense de sa catégorie", () => {
  const r = agregerBudget([tx(-100, "DEPENSE", "loisirs", "Loisirs"), tx(30, "DEPENSE", "loisirs", "Loisirs")]);
  assert.equal(r.depenses, 70);
  assert.deepEqual(r.parCategorie, [{ categoryId: "loisirs", categoryName: "Loisirs", value: 70 }]);
});

test("#23 : catégorie plus remboursée que dépensée absente de la répartition", () => {
  const r = agregerBudget([tx(-20, "DEPENSE", "sante"), tx(50, "DEPENSE", "sante"), tx(-80, "DEPENSE", "alim")]);
  assert.deepEqual(r.parCategorie.map((c) => c.categoryId), ["alim"]);
  assert.equal(r.depenses, 50);
});

test("#28 : un versement épargne ne gonfle pas les dépenses, il est totalisé à part", () => {
  const r = agregerBudget([tx(3000, "REVENU", "salaire"), tx(-500, "EPARGNE", "pea"), tx(-200, "TRANSFERT", "interne"), tx(-1000, "DEPENSE", "loyer")]);
  assert.deepEqual([r.revenus, r.depenses, r.epargne], [3000, 1000, 500]);
  assert.deepEqual(tauxEpargne(r), { reel: 16.67, possible: 66.67 });
  assert.deepEqual(tauxEpargne({ revenus: 0, depenses: 10, epargne: 0 }), { reel: null, possible: null });
});

test("#30 : regroupement par identifiant, deux catégories homonymes restent séparées", () => {
  const r = agregerBudget([tx(-10, "DEPENSE", "a", "Autres"), tx(-20, "DEPENSE", "b", "Autres")]);
  assert.equal(r.parCategorie.length, 2);
});

test("#30 : début du mois = 1er du mois de Paris à minuit UTC, comme les dates en base", () => {
  // 1er décembre 00 h 30 à Paris = 30 novembre 23 h 30 UTC : on est déjà en décembre.
  assert.equal(iso(debutDuMois(new Date("2026-11-30T23:30:00Z"))), "2026-12-01");
  assert.equal(iso(debutDuMois(new Date("2026-12-02T10:00:00Z"))), "2026-12-01");
  assert.equal(iso(debutDuMois(new Date("2026-11-30T22:30:00Z"))), "2026-11-01");
});

test("#26 : périodes mois / 3 mois / année et période précédente", () => {
  const m = periodeBudget("2026-03", "mois");
  assert.deepEqual([iso(m.debut), iso(m.fin), iso(m.precedente.debut), iso(m.precedente.fin)], ["2026-03-01", "2026-04-01", "2026-02-01", "2026-03-01"]);
  const t = periodeBudget("2026-02", "3mois");
  assert.deepEqual([iso(t.debut), iso(t.fin), iso(t.precedente.debut)], ["2025-12-01", "2026-03-01", "2025-09-01"]);
  const a = periodeBudget("2026-07", "annee");
  assert.deepEqual([iso(a.debut), iso(a.fin), iso(a.precedente.debut)], ["2026-01-01", "2027-01-01", "2025-01-01"]);
  assert.equal(iso(periodeBudget("n'importe quoi", "mois", new Date("2026-12-02T10:00:00Z")).mois), "2026-12-01");
});

test("#26 : écart en € et en %, sans % quand la base est nulle", () => {
  assert.deepEqual(ecart(120, 100), { montant: 20, pourcent: 20 });
  assert.deepEqual(ecart(50, 0), { montant: 50, pourcent: null });
});

test("#27 : plafond — ok, alerte à 80 %, dépassé au-delà de 100 %", () => {
  assert.equal(etatPlafond(50, 100).etat, "ok");
  assert.equal(etatPlafond(80, 100).etat, "alerte");
  assert.deepEqual([etatPlafond(130, 100).etat, etatPlafond(130, 100).reste], ["depasse", -30]);
});

test("#24 : seul le compte courant d'un détenteur personnel est inclus par défaut", () => {
  assert.equal(inclusDansBudgetParDefaut("COMPTE_COURANT", "PERSONNEL"), true);
  assert.equal(inclusDansBudgetParDefaut("COMPTE_COURANT", "SCI"), false);
  assert.equal(inclusDansBudgetParDefaut("COMPTE_COURANT", "EURL"), false);
  assert.equal(inclusDansBudgetParDefaut("LIVRET_A", "PERSONNEL"), false);
  assert.equal(inclusDansBudgetParDefaut("COMPTE_COURANT_SOCIETE", "PERSONNEL"), false);
});

test("#29 : épargne de précaution = comptes courants et livrets, pas PEA ni crypto", () => {
  assert.equal(estEpargneDePrecaution("LIVRET_A"), true);
  assert.equal(estEpargneDePrecaution("COMPTE_COURANT"), true);
  assert.equal(estEpargneDePrecaution("PEA"), false);
  assert.equal(estEpargneDePrecaution("CRYPTO"), false);
  assert.equal(estEpargneDePrecaution("PEL"), false);
});

test("salaire versé du 25 au 31 : compte dans le budget du mois suivant", () => {
  assert.equal(iso(dateBudgetaire(new Date("2026-11-30"), "Salaire")), "2026-12-01");
  assert.equal(iso(dateBudgetaire(new Date("2026-11-25"), "Salaire")), "2026-12-01");
  assert.equal(iso(dateBudgetaire(new Date("2026-12-28"), "Salaire")), "2027-01-01");
  // Avant le 25, ou une autre catégorie : date réelle.
  assert.equal(iso(dateBudgetaire(new Date("2026-11-24"), "Salaire")), "2026-11-24");
  assert.equal(iso(dateBudgetaire(new Date("2026-11-30"), "Revenus fonciers")), "2026-11-30");
});

// Audit n° 3 : la date d'un relevé de solde ne doit pas dépendre du fuseau de la machine (PC à Paris ou Vercel en UTC).
test("jourParis : le jour du calendrier de Paris, à minuit UTC", () => {
  assert.equal(jourParis(new Date("2026-12-03T23:30:00Z")).toISOString(), "2026-12-04T00:00:00.000Z");
  assert.equal(jourParis(new Date("2026-12-03T06:00:00Z")).toISOString(), "2026-12-03T00:00:00.000Z");
  assert.equal(jourParis(new Date("2026-07-14T21:59:00Z")).toISOString(), "2026-07-14T00:00:00.000Z");
});
