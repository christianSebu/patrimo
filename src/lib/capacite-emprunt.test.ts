import { test } from "node:test";
import assert from "node:assert/strict";
import { capaciteEmprunt, capitalPourMensualite, revenusMensuels } from "./capacite-emprunt";
import { generateSchedule } from "./loans/schedule";

test("4 000 € de revenus, 500 € de charges, seuil 35 % → mensualité disponible 900 €", () => {
  const c = capaciteEmprunt({ revenus: 4_000, charges: 500, seuil: 35, dureeMois: 300, taux: 3.5, tauxAssurance: 0 });
  assert.equal(c.tauxEndettement, 12.5);
  assert.equal(c.mensualiteDisponible, 900);
  assert.equal(c.resteAVivre, 2_600);
});

test("montant empruntable = formule d'annuité, assurance déduite de la mensualité", () => {
  // 200 000 € sur 20 ans à 3,5 % : mensualité hors assurance 1 159,92 € (cas de référence du moteur de prêt).
  assert.ok(Math.abs(capitalPourMensualite(1_159.92, 240, 3.5, 0) - 200_000) < 5);
  // Avec 0,30 % d'assurance sur le capital : 50 €/mois de plus pour le même capital.
  assert.ok(Math.abs(capitalPourMensualite(1_209.92, 240, 3.5, 0.3) - 200_000) < 5);
  // Taux nul : capital = mensualité × durée.
  assert.equal(capitalPourMensualite(1_000, 120, 0, 0), 120_000);
});

test("le capital trouvé redonne la mensualité avec le moteur d'échéancier", () => {
  const capital = capitalPourMensualite(900, 300, 3.5, 0.3);
  const [premiere] = generateSchedule({
    initialAmount: capital,
    interestRate: 3.5,
    insuranceRate: 0.3,
    insuranceBase: "CAPITAL_INITIAL",
    durationMonths: 300,
    amortizationType: "AMORTISSABLE",
    firstPaymentDate: new Date(Date.UTC(2027, 0, 5)),
  });
  assert.ok(Math.abs(premiere.totalPayment - 900) < 0.05, `mensualité ${premiere.totalPayment}`);
});

test("seuil déjà dépassé : rien d'empruntable", () => {
  const c = capaciteEmprunt({ revenus: 3_000, charges: 1_200, seuil: 35, dureeMois: 240, taux: 3.5, tauxAssurance: 0.3 });
  assert.equal(c.mensualiteDisponible, 0);
  assert.equal(c.montantEmpruntable, 0);
});

test("sans revenus, pas de calcul", () => {
  assert.equal(capaciteEmprunt({ revenus: 0, charges: 0, seuil: 35, dureeMois: 240, taux: 3, tauxAssurance: 0 }).tauxEndettement, null);
});

test("loyers retenus à 70 %, moyenne sur les mois avec données", () => {
  // 6 mois : 18 000 € de salaire + 6 000 € de loyers → (18 000 + 4 200) / 6.
  assert.equal(revenusMensuels(24_000, 6_000, 70, 6), 3_700);
  assert.equal(revenusMensuels(8_000, 0, 70, 2), 4_000);
  assert.equal(revenusMensuels(1_000, 0, 70, 0), 0);
});
