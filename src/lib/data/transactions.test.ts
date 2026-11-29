import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@/generated/prisma/client";
import { cleRepli, apparierVirements } from "./transactions";

const tx = (id: string, accountId: string, amount: number, jour: string) => ({ id, accountId, amount, bookingDate: new Date(jour) });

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
