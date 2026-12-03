import { test } from "node:test";
import assert from "node:assert/strict";
import { resumeCredit } from "./rapport";

const jour = (a: number, m: number, j: number) => new Date(Date.UTC(a, m, j));
// Prêt de 3 000 € débloqué le 01/11/2025, 3 échéances mensuelles le 5.
const pret = {
  startDate: jour(2025, 10, 1),
  initialAmount: 3000,
  schedules: [
    { dueDate: jour(2025, 11, 5), interestPart: 10, insurancePart: 1, remainingAfter: 2000 },
    { dueDate: jour(2026, 0, 5), interestPart: 7, insurancePart: 1, remainingAfter: 1000 },
    { dueDate: jour(2026, 1, 5), interestPart: 3, insurancePart: 1, remainingAfter: 0 },
  ],
};

test("rapport annuel : reste dû au début et à la fin, intérêts et assurance payés sur l'année", () => {
  const r = resumeCredit(pret, jour(2026, 0, 1), jour(2026, 11, 31));
  assert.deepEqual(r, { resteDebut: 2000, resteFin: 0, interets: 10, assurance: 2 });
});

test("rapport annuel : année en cours, seules les échéances déjà passées comptent", () => {
  const r = resumeCredit(pret, jour(2026, 0, 1), jour(2026, 0, 20));
  assert.deepEqual(r, { resteDebut: 2000, resteFin: 1000, interets: 7, assurance: 1 });
});

test("rapport annuel : un crédit débloqué après le 1er janvier part de 0", () => {
  const r = resumeCredit(pret, jour(2025, 0, 1), jour(2025, 11, 31));
  assert.deepEqual(r, { resteDebut: 0, resteFin: 2000, interets: 10, assurance: 1 });
});
