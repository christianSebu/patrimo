import { test } from "node:test";
import assert from "node:assert/strict";
import { detecterRecurrents } from "./recurrents";

const maintenant = new Date("2026-12-02");
const d = (cle: string, montant: number, jour: string) => ({ cle, libelle: cle, montant, date: new Date(jour), categorie: null });

test("abonnement mensuel présent depuis 3 mois : détecté, prochaine échéance estimée", () => {
  const r = detecterRecurrents([d("YOUTUBE", -12.99, "2026-09-30"), d("YOUTUBE", -12.99, "2026-10-30"), d("YOUTUBE", -12.99, "2026-11-30")], maintenant);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].frequence, r[0].montant, r[0].mensuel], ["mensuel", 12.99, 12.99]);
  assert.equal(r[0].prochaine.toISOString().slice(0, 10), "2026-12-30");
});

test("achat ponctuel ou trop fréquent (Uber Eats) : pas un abonnement", () => {
  assert.equal(detecterRecurrents([d("ZARA", -60, "2026-11-12")], maintenant).length, 0);
  const uber = ["2026-11-02", "2026-11-05", "2026-11-09", "2026-11-14", "2026-11-20", "2026-11-28"].map((j) => d("UBER EATS", -20, j));
  assert.equal(detecterRecurrents(uber, maintenant).length, 0);
});

test("montant qui varie trop : écarté ; légère variation : gardé", () => {
  assert.equal(detecterRecurrents([d("X", -10, "2026-09-05"), d("X", -50, "2026-10-05"), d("X", -12, "2026-11-05")], maintenant).length, 0);
  assert.equal(detecterRecurrents([d("EDF", -80, "2026-09-05"), d("EDF", -84, "2026-10-05"), d("EDF", -78, "2026-11-05")], maintenant).length, 1);
});

test("abonnement arrêté depuis plus de 45 jours : plus listé", () => {
  assert.equal(detecterRecurrents([d("NETFLIX", -13.49, "2026-07-10"), d("NETFLIX", -13.49, "2026-08-10"), d("NETFLIX", -13.49, "2026-09-10")], maintenant).length, 0);
});

test("annuel : 2 occurrences à un an d'écart, ramené au mois", () => {
  const r = detecterRecurrents([d("AMAZON PRIME", -69.9, "2025-11-20"), d("AMAZON PRIME", -69.9, "2026-11-20")], maintenant);
  assert.deepEqual([r[0].frequence, r[0].mensuel], ["annuel", 5.83]);
});
