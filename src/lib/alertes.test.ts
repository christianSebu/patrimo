import { test } from "node:test";
import assert from "node:assert/strict";
import { alertesPlafonds, alertesDepenses, alertesVirementsRecus } from "./alertes";
import { formatEUR } from "./format";

const lignes = [
  { categoryId: "resto", categoryName: "Restaurants", value: 212 },
  { categoryId: "courses", categoryName: "Courses", value: 470 },
  { categoryId: "loisirs", categoryName: "Loisirs", value: 40 },
];
const plafonds = new Map([
  ["resto", 250],
  ["courses", 450],
  ["loisirs", 200],
]);

test("alertes de plafond : à 80 % et au-delà de 100 %, une clé par état et par mois", () => {
  const alertes = alertesPlafonds("CONSOLIDE", "2026-12", lignes, plafonds);
  assert.deepEqual(
    alertes.map((a) => a.cle),
    ["plafond:CONSOLIDE:2026-12:resto:alerte", "plafond:CONSOLIDE:2026-12:courses:depasse"]
  );
  assert.equal(alertes[1].titre, "Plafond dépassé : Courses");
  assert.ok(alertes[0].corps.startsWith(`${formatEUR(212)} dépensés sur ${formatEUR(250)}`), alertes[0].corps);
});

test("alertes de plafond : une catégorie plafonnée sans dépense ne déclenche rien", () => {
  assert.deepEqual(alertesPlafonds("CONSOLIDE", "2026-12", [], new Map([["resto", 250]])), []);
});

test("dépense inhabituelle : seulement les sorties d'au moins le seuil", () => {
  const alertes = alertesDepenses(
    [
      { id: "t1", label: "Carte · garage", amount: -450, compte: "Compte courant", accountId: "c1", bookingDate: new Date("2026-12-03") },
      { id: "t2", label: "Carte · boulangerie", amount: -4.2, compte: "Compte courant", accountId: "c1", bookingDate: new Date("2026-12-03") },
      { id: "t3", label: "Salaire", amount: 3200, compte: "Compte courant", accountId: "c1", bookingDate: new Date("2026-12-03") },
      { id: "t4", label: "Prélèvement assurance", amount: -300, compte: "Compte courant", accountId: "c1", bookingDate: new Date("2026-12-03") },
    ],
    300
  );
  assert.deepEqual(alertes.map((a) => a.cle), [
    "depense:c1:2026-12-03:-450.00:Carte · garage",
    "depense:c1:2026-12-03:-300.00:Prélèvement assurance",
  ]);
  assert.equal(alertes[0].titre, `Dépense de ${formatEUR(450)}`);
  // La notification ouvre les transactions du compte concerné.
  assert.equal(alertes[0].url, "/comptes/c1?onglet=transactions");
});

test("dépense en attente recréée à chaque synchro (nouvel id) : même alerte, envoyée une fois", () => {
  const op = (id: string) => ({ id, label: "Carte · garage", amount: -450, compte: "CB", accountId: "c1", bookingDate: new Date("2026-12-03") });
  assert.equal(alertesDepenses([op("lundi")], 300)[0].cle, alertesDepenses([op("mardi")], 300)[0].cle);
});

test("virements reçus : toutes les entrées d'argent, quel que soit le montant", () => {
  const op = (id: string, amount: number, label: string) => ({ id, label, amount, compte: "Compte courant", accountId: "c1", bookingDate: new Date("2026-12-03") });
  const alertes = alertesVirementsRecus([op("a", 2450.12, "VIR SALAIRE"), op("b", 3, "REMB"), op("c", -40, "Carte")]);
  assert.deepEqual(alertes.map((a) => a.titre), [`Virement reçu : ${formatEUR(2450.12)}`, `Virement reçu : ${formatEUR(3)}`]);
  assert.equal(alertes[0].corps, "VIR SALAIRE · Compte courant");
  assert.equal(alertes[0].url, "/comptes/c1?onglet=transactions");
  // Clé stable, distincte de celle d'une dépense.
  assert.equal(alertes[0].cle, "virement:c1:2026-12-03:2450.12:VIR SALAIRE");
});

test("plafond d'une vue société : le nom de la société dans l'alerte", () => {
  const [a] = alertesPlafonds("SOCIETE:s1", "2026-12", [{ categoryId: "resto", categoryName: "Restaurants", value: 300 }], new Map([["resto", 250]]), "SCI — Les Tilleuls");
  assert.match(a.corps, /SCI — Les Tilleuls/);
});
