import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSchedule, generatePhasedSchedule, remainingCapitalAt, addMonths, type ScheduleRow } from "./schedule";
import { computeEventRegeneration } from "./events";

const debut = new Date(Date.UTC(2026, 0, 5));
const somme = (rows: ScheduleRow[], k: keyof ScheduleRow) => Math.round(rows.reduce((s, r) => s + (r[k] as number), 0) * 100) / 100;
const base = { interestRate: 3.5, insuranceRate: 0, insuranceBase: "CAPITAL_INITIAL" as const, firstPaymentDate: debut };

// Cas de référence validé en L4a : mensualité bancaire standard.
test("amortissable 200 000 € / 20 ans / 3,5 % → 1 159,92 €, CRD final 0", () => {
  const rows = generateSchedule({ ...base, initialAmount: 200_000, durationMonths: 240, amortizationType: "AMORTISSABLE" });
  assert.equal(rows.length, 240);
  assert.equal(rows[0].totalPayment, 1159.92);
  assert.equal(rows.at(-1)!.remainingAfter, 0);
  assert.equal(somme(rows, "principalPart"), 200_000);
});

test("in fine : intérêts seuls puis tout le capital à la dernière échéance", () => {
  const rows = generateSchedule({ ...base, initialAmount: 100_000, durationMonths: 120, amortizationType: "IN_FINE" });
  assert.ok(rows.slice(0, -1).every((r) => r.principalPart === 0 && r.remainingAfter === 100_000));
  assert.equal(rows.at(-1)!.principalPart, 100_000);
  assert.equal(rows.at(-1)!.remainingAfter, 0);
});

test("différé partiel 6 mois sur 150 000 € : CRD inchangé pendant le différé, puis amorti à 0", () => {
  const rows = generatePhasedSchedule({
    ...base, initialAmount: 150_000,
    phases: [{ phaseType: "DIFFERE_PARTIEL", months: 6 }, { phaseType: "AMORTISSEMENT", months: 234 }],
  });
  assert.equal(rows.length, 240);
  assert.ok(rows.slice(0, 6).every((r) => r.principalPart === 0 && r.remainingAfter === 150_000 && r.interestPart > 0));
  assert.equal(rows.at(-1)!.remainingAfter, 0);
});

test("différé total : intérêts capitalisés, le CRD augmente puis est amorti à 0", () => {
  const rows = generatePhasedSchedule({
    ...base, initialAmount: 150_000,
    phases: [{ phaseType: "DIFFERE_TOTAL", months: 6 }, { phaseType: "AMORTISSEMENT", months: 234 }],
  });
  assert.ok(rows[5].remainingAfter > 150_000);
  assert.ok(rows.slice(0, 6).every((r) => r.principalPart === 0 && r.totalPayment === 0));
  assert.equal(rows.at(-1)!.remainingAfter, 0);
});

test("remboursement anticipé « durée réduite » : même mensualité, moins d'échéances", () => {
  const avant = generateSchedule({ ...base, initialAmount: 200_000, durationMonths: 240, amortizationType: "AMORTISSABLE" });
  const figees = avant.slice(0, 60);
  const res = computeEventRegeneration(
    { initialAmount: 200_000, interestRate: 3.5, insuranceRate: 0, insuranceBase: "CAPITAL_INITIAL" },
    { remainingBefore: figees.at(-1)!.remainingAfter, currentMonthlyPayment: 1159.92, originalRemainingCount: 180, effectiveDate: avant[60].dueDate },
    { eventType: "REMB_ANTICIPE", amount: 20_000, impact: "ALLONGE_DUREE" },
  );
  assert.equal(res.startCapital, Math.round((figees.at(-1)!.remainingAfter - 20_000) * 100) / 100);
  assert.ok(res.rows.length < 180);
  assert.ok(Math.abs(res.newMonthlyPayment - 1159.92) < 0.01);
  assert.equal(res.rows.at(-1)!.remainingAfter, 0);
});

test("CRD à une date : capital initial avant la 1re échéance, puis CRD de la dernière échue", () => {
  const rows = generateSchedule({ ...base, initialAmount: 200_000, durationMonths: 240, amortizationType: "AMORTISSABLE" });
  assert.equal(remainingCapitalAt(rows, 200_000, new Date(Date.UTC(2025, 11, 31))), 200_000);
  assert.equal(remainingCapitalAt(rows, 200_000, rows[11].dueDate), rows[11].remainingAfter);
});

// Audit n° 2 : une 1re échéance le 31 donnait le 3 mars puis le 31 mars (février sauté, mars en double).
test("addMonths reste dans le mois visé : 31 janvier + 1 mois = dernier jour de février", () => {
  const jour = (a: number, m: number, j: number) => new Date(Date.UTC(a, m, j));
  assert.deepEqual(addMonths(jour(2027, 0, 31), 1), jour(2027, 1, 28));
  assert.deepEqual(addMonths(jour(2028, 0, 31), 1), jour(2028, 1, 29));
  assert.deepEqual(addMonths(jour(2027, 2, 31), 1), jour(2027, 3, 30));
  assert.deepEqual(addMonths(jour(2027, 2, 31), -1), jour(2027, 1, 28));
  assert.deepEqual(addMonths(jour(2027, 0, 15), 13), jour(2028, 1, 15));
  const echeances = generateSchedule({ ...base, firstPaymentDate: jour(2027, 0, 31), initialAmount: 12_000, durationMonths: 4, amortizationType: "AMORTISSABLE" });
  assert.deepEqual(
    echeances.map((r) => r.dueDate.toISOString().slice(0, 10)),
    ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]
  );
});
