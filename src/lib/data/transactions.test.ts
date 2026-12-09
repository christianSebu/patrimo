import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@/generated/prisma/client";
import { cleRepli, apparierVirements, motifDepuisLibelle, cleCommercant, aInserer, mapEbTransaction, resumeStatuts, matchTransaction } from "./transactions";
import type { EbTransaction } from "@/lib/enablebanking/client";

test("règle à montant max : Uber Eats ≤ 35 € = plat, au-delà la règle suivante (courses)", () => {
  const regles = [
    { pattern: "UBER\\s*\\*?EATS", categoryId: "restaurants", montantMax: new Prisma.Decimal(35) },
    { pattern: "UBER\\s*\\*?EATS", categoryId: "alimentation", montantMax: null },
    { pattern: "UBER", categoryId: "transport" },
  ];
  assert.equal(matchTransaction(regles, { label: "UBER    EATS HELP.UBER.COM", amount: -20.26 }), "restaurants");
  assert.equal(matchTransaction(regles, { label: "CARTE 07/10/26 UBER *EATS HELP.U CB*1111", amount: -35 }), "restaurants");
  assert.equal(matchTransaction(regles, { label: "PAIEMENT CB 1310 HELP.UBER.COM UBER   *EATS CARTE 2222", amount: -67.2 }), "alimentation");
  assert.equal(matchTransaction(regles, { label: "CARTE 30/10/26 UBER *TRIP CB*1111", amount: -8.2 }), "transport");
});

const eb = (champs: Partial<EbTransaction>): EbTransaction => ({
  transaction_amount: { amount: "1078", currency: "EUR" },
  credit_debit_indicator: "DBIT",
  remittance_information: ["VIR INST COMPTE GESTION IMMOBIL"],
  ...champs,
});

test("opération sans date : datée d'aujourd'hui à minuit (clé stable d'une synchro à l'autre) et en attente", () => {
  const m = mapEbTransaction("a", eb({ status: "BOOK" }), true);
  assert.equal(m.bookingDate.toISOString(), `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  assert.equal(m.enAttente, true);
});

test("en attente : statut d'attente, ou pas de date de comptabilisation chez une banque qui en donne", () => {
  assert.equal(mapEbTransaction("a", eb({ status: "BOOK", booking_date: "2026-11-30" }), true).enAttente, false);
  assert.equal(mapEbTransaction("a", eb({ status: "PDNG", booking_date: "2026-11-30" }), true).enAttente, true);
  assert.equal(mapEbTransaction("a", eb({ status: "OTHR", transaction_date: "2026-11-20" }), true).enAttente, true);
  // banque qui ne donne jamais de date de comptabilisation : rien n'est mis en attente pour autant
  assert.equal(mapEbTransaction("a", eb({ status: "BOOK", transaction_date: "2026-11-20" }), false).enAttente, false);
  assert.equal(resumeStatuts([eb({ status: "BOOK", booking_date: "x", transaction_date: "y" }), eb({ status: "OTHR", transaction_date: "y" })]), "BOOK : 1 · OTHR sans date compta : 1");
});

test("aInserer : deux achats identiques le même jour restent deux transactions", () => {
  const uber = { bookingDate: new Date("2026-11-30"), amount: -20.26, label: "UBER EATS" };
  const enBase = { ...uber, externalId: null, amount: new Prisma.Decimal("-20.26") };
  assert.equal(aInserer([uber, { ...uber }], []).length, 2);
  assert.equal(aInserer([uber, { ...uber }], [enBase]).length, 1); // fusionné autrefois : seul le manquant revient
  assert.equal(aInserer([uber, { ...uber }], [enBase, enBase]).length, 0);
});

test("aInserer : par externalId quand la banque en fournit un", () => {
  const t = { externalId: "a", bookingDate: new Date("2026-11-30"), amount: -5, label: "X" };
  assert.deepEqual(aInserer([t, { ...t, externalId: "b" }, { ...t, externalId: "b" }], [t]), [{ ...t, externalId: "b" }]);
});

const regle = (libelle: string) => new RegExp(motifDepuisLibelle(libelle), "i");

test("règle apprise : reconnaît le même commerçant le mois suivant", () => {
  const r = regle("PAIEMENT PSC 1203 LYON 3E ARR COMPOSE CAR");
  assert.ok(r.test("PAIEMENT PSC 0104 LYON 3E ARR COMPOSE CAR"));
  assert.ok(r.test("PAIEMENT PSC 2911 LYON 3E ARR COMPOSE CAR CARTE 4000XXXX0000"));
  assert.ok(!r.test("PAIEMENT PSC 0104 LYON 3E ARR BOULANGERIE"));
});

test("règle apprise : caractères spéciaux échappés, prélèvement récurrent", () => {
  const r = regle("ECH PRET CAP+IN 10274 001 0045");
  assert.ok(r.test("ECH PRET CAP+IN 10274 002 0046"));
  assert.ok(regle("PRLV SEPA KEYYO PRELEVEMENT KEYYO DU 05/11").test("PRLV SEPA KEYYO PRELEVEMENT KEYYO DU 05/12"));
});

test("règle apprise : les noms de mois sont ignorés comme les dates", () => {
  const salaire = regle("VIR INST ACME CONSEIL REMUNERATION JUILLET 2026.");
  assert.ok(salaire.test("VIR INST ACME CONSEIL REMUNERATION DECEMBRE 2026"));
  assert.ok(salaire.test("VIR INST ACME CONSEIL REMUNERATION AOÛT 2026"));
  // Mois au milieu du libellé, suivi d'autres mots stables.
  const loyer = regle("VIR INST LOYER OCTOBRE 2026 VH1234567ABCD01 ACME CONSEIL");
  assert.ok(loyer.test("VIR INST LOYER NOVEMBRE 2026 VH6300000000001 ACME CONSEIL"));
  assert.ok(!loyer.test("VIR INST LOYER NOVEMBRE 2026 AUTRE SOCIETE"));
  assert.equal(cleCommercant("REMUNERATION JUILLET 2026"), cleCommercant("REMUNERATION Décembre 2026"));
});

test("libellé sans mot distinctif : repli sur le libellé exact", () => {
  const r = regle("PAIEMENT CB 1203 PARIS");
  assert.ok(r.test("PAIEMENT CB 1203 PARIS"));
  assert.ok(!r.test("PAIEMENT CB 0104 PARIS"));
});

test("clé commerçant : mêmes mots stables = même groupe", () => {
  assert.equal(cleCommercant("MAGASIN U PSC 1203 RUNGIS"), cleCommercant("Magasin U PSC 0104 Rungis"));
  assert.notEqual(cleCommercant("MAGASIN U PSC 1203 RUNGIS"), cleCommercant("AMAZON PAYMENTS PARIS 1203"));
});

const tx = (id: string, accountId: string, amount: number, jour: string, ownerId = "perso") => ({ id, accountId, ownerId, amount, bookingDate: new Date(jour) });

test("salaire EURL → compte perso : pas un virement interne (détenteurs différents)", () => {
  assert.deepEqual(apparierVirements([tx("a", "ACME", -4000, "2026-11-30", "eurl"), tx("b", "CM", 4000, "2026-11-30", "perso")]), []);
});

test("virement interne : montants opposés, comptes différents, ≤ 3 jours", () => {
  assert.deepEqual(apparierVirements([tx("a", "CM", -500, "2026-11-01"), tx("b", "BOURSO", 500, "2026-11-03")]), [["a", "b"]]);
});

test("pas de virement : même compte, plus de 3 jours, ou même signe", () => {
  assert.deepEqual(apparierVirements([tx("a", "CM", -500, "2026-11-01"), tx("b", "CM", 500, "2026-11-01")]), []);
  assert.deepEqual(apparierVirements([tx("a", "CM", -500, "2026-11-01"), tx("b", "BOURSO", 500, "2026-11-05")]), []);
  assert.deepEqual(apparierVirements([tx("a", "CM", 500, "2026-11-01"), tx("b", "BOURSO", 500, "2026-11-01")]), []);
});

test("une transaction n'est appariée qu'une fois", () => {
  const paires = apparierVirements([
    tx("a", "CM", -500, "2026-11-01"), tx("b", "BOURSO", 500, "2026-11-01"), tx("c", "LIVRET", 500, "2026-11-01"),
  ]);
  assert.deepEqual(paires, [["a", "b"]]);
});

// Une transaction relue en base (Decimal) doit donner la même clé que la
// même transaction reçue de la banque (number) — sinon doublon à chaque sync.
test("clé de repli identique pour un montant Decimal et number", () => {
  const date = new Date("2026-11-03");
  assert.equal(cleRepli(date, new Prisma.Decimal("-12.50"), "CB CARREFOUR"), cleRepli(date, -12.5, "CB CARREFOUR"));
});

test("clé de repli différente si le montant ou le libellé change", () => {
  const date = new Date("2026-11-03");
  assert.notEqual(cleRepli(date, -12.5, "CB CARREFOUR"), cleRepli(date, -12.51, "CB CARREFOUR"));
  assert.notEqual(cleRepli(date, -12.5, "CB CARREFOUR"), cleRepli(date, -12.5, "CB LIDL"));
});

test("aInserer : libellé définitif reçu, provisoire déjà en base → rien d'inséré", () => {
  const jour = new Date("2026-12-02");
  const enBase = { externalId: null, bookingDate: jour, amount: new Prisma.Decimal("-200.00"), label: "VIR SEPA compte Epargne" };
  const definitif = { bookingDate: jour, amount: -200, label: "VIR SEPA compte Epargne Virement depuis Ma Banque Réf : SCT400000000000000000000001" };
  assert.equal(aInserer([definitif], [enBase]).length, 0);
});

test("aInserer : provisoire et définitif reçus ensemble → une seule insertion", () => {
  const jour = new Date("2026-12-02");
  const court = { bookingDate: jour, amount: -9.9, label: "PRLV SEPA ASSUREUR VIE" };
  const long = { bookingDate: jour, amount: -9.9, label: "PRLV SEPA ASSUREUR VIE Contrat 12345678" };
  assert.equal(aInserer([court, long], []).length, 1);
});

test("aInserer : espaces en trop dans le libellé → même opération", () => {
  const jour = new Date("2026-12-01");
  const enBase = { externalId: null, bookingDate: jour, amount: -4.5, label: "CARTE 01/12/26 BOULANGERIE 2 CB*1111" };
  assert.equal(aInserer([{ bookingDate: jour, amount: -4.5, label: "CARTE 01/12/26 BOULANGERIE   2 CB*1111" }], [enBase]).length, 0);
});

test("aInserer : même libellé mais autre montant → inséré", () => {
  const jour = new Date("2026-12-02");
  const enBase = { externalId: null, bookingDate: jour, amount: -9.9, label: "PRLV SEPA ASSUREUR VIE" };
  assert.equal(aInserer([{ bookingDate: jour, amount: -19.9, label: "PRLV SEPA ASSUREUR VIE Contrat 12345678" }], [enBase]).length, 1);
});

test("mapEbTransaction : date de comptabilisation 1970 (factice) traitée comme absente", () => {
  const m = mapEbTransaction("a", eb({ status: "BOOK", booking_date: "1970-01-01", transaction_date: "2026-12-05" }), true);
  assert.deepEqual(m.bookingDate, new Date("2026-12-05"));
  assert.equal(m.enAttente, true); // remplacée par la version comptabilisée à la synchro suivante
});

test("mapEbTransaction : aucune date plausible → date du jour, jamais 1970", () => {
  const m = mapEbTransaction("a", eb({ status: "BOOK", booking_date: "1970-01-01", transaction_date: "1970-01-01" }), true);
  assert.ok(m.bookingDate.getUTCFullYear() >= 2026);
});
