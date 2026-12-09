import { test } from "node:test";
import assert from "node:assert/strict";
import { filtreTransactions, idsDuGroupe, resumer, versCompteMcp } from "./outils";
import { cleCommercant, grouperParCommercant } from "@/lib/data/transactions";

const tx = (id: string, label: string, amount: number) => ({ id, label, amount });
const ligne = (montant: number) => ({ date: "2026-11-03", libelle: "X", montant, categorie: null, compte: "CC", virementInterne: false, miseDeCote: false });

test("grouperParCommercant : minimum 1 garde les uniques", () => {
  const t = [tx("1", "CB NETFLIX 12/11", -9.99), tx("2", "CB NETFLIX 12/10", -9.99), tx("3", "CB PHARMACIE X", -12)];
  assert.equal(grouperParCommercant(t, 2).length, 1);
  assert.equal(grouperParCommercant(t, 1).length, 2);
});

test("resumer : limite appliquée aux lignes, pas au total", () => {
  const r = resumer(Array.from({ length: 12 }, () => ligne(-10)), 5);
  assert.deepEqual([r.transactions.length, r.nombre, r.total], [5, 12, -120]);
});

test("filtreTransactions : texte insensible à la casse, période et montants", () => {
  const w = filtreTransactions({ texte: "uber", du: "2026-01-01", au: "2026-12-31", montantMax: 0 });
  assert.deepEqual(w.label, { contains: "uber", mode: "insensitive" });
  assert.deepEqual(w.bookingDate, { gte: new Date(Date.UTC(2026, 0, 1)), lte: new Date(Date.UTC(2026, 11, 31)) });
  assert.deepEqual(w.amount, { lte: 0 });
});

test("filtreTransactions : date invalide refusée", () => {
  assert.throws(() => filtreTransactions({ du: "01/02/2026" }), /AAAA-MM-JJ/);
});

test("idsDuGroupe : seulement les transactions du commerçant", () => {
  const t = [tx("1", "CB NETFLIX 12/11", -9.99), tx("3", "CB PHARMACIE X", -12)];
  assert.deepEqual(idsDuGroupe(t, cleCommercant("CB NETFLIX 01/01")), ["1"]);
});

test("versCompteMcp : aucune donnée sensible", () => {
  const compte = {
    id: "a1", label: "Compte courant", iban: "chiffré", cryptoAddress: "bc1q", cryptoChain: "BTC", connectionId: "c1",
    externalAccountId: "ext", accountType: "COMPTE_COURANT", currentBalance: 1234.5, lastValuedAt: new Date(Date.UTC(2026, 10, 30)),
    institution: { name: "Banque" }, ownerName: "Personnel",
  };
  const c = versCompteMcp(compte);
  for (const k of ["iban", "cryptoAddress", "connectionId", "externalAccountId", "connection"]) assert.ok(!(k in c), k);
  assert.deepEqual(c, { nom: "Compte courant", etablissement: "Banque", type: "COMPTE_COURANT", detenteur: "Personnel", solde: 1234.5, dateSolde: "2026-11-30" });
});

import { vueMcp, McpErreur } from "./outils";

test("vueMcp : vues fixes, nom de société sans tenir compte de la casse", () => {
  const societes = [{ id: "s1", name: "Les Tilleuls", type: "SCI" as const }];
  assert.equal(vueMcp(undefined, societes), "CONSOLIDE");
  assert.equal(vueMcp("PROFESSIONNEL", societes), "PROFESSIONNEL");
  assert.equal(vueMcp("les tilleuls", societes), "SOCIETE:s1");
  assert.equal(vueMcp("SCI — Les Tilleuls", societes), "SOCIETE:s1");
});

test("vueMcp : société inconnue → erreur qui liste les sociétés", () => {
  assert.throws(() => vueMcp("inconnue", [{ id: "s1", name: "Les Tilleuls", type: "SCI" }]), (e: unknown) => e instanceof McpErreur && /Les Tilleuls/.test(e.message));
});
