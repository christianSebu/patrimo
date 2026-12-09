import { test } from "node:test";
import assert from "node:assert/strict";
import { partsReelles, verifierParticipation, type Participation } from "./participations";

const P = "perso";
const chaine: Participation[] = [
  { societeId: "eurl", detenteurId: P, pourcentage: 100 },
  { societeId: "sci", detenteurId: P, pourcentage: 10 },
  { societeId: "sci", detenteurId: "eurl", pourcentage: 90 },
];

test("part réelle en cascade : SCI 10 % direct + 90 % via l'EURL à 100 % = 100 %", () => {
  const parts = partsReelles(["eurl", "sci"], chaine, P);
  assert.equal(parts.get("eurl"), 1);
  assert.ok(Math.abs(parts.get("sci")! - 1) < 1e-9);
});

test("associé extérieur : 50 % saisi pour soi, le reste à quelqu'un d'autre → 0,5", () => {
  assert.equal(partsReelles(["sci"], [{ societeId: "sci", detenteurId: P, pourcentage: 50 }], P).get("sci"), 0.5);
});

test("sans participation : société comptée à 100 %", () => {
  assert.equal(partsReelles(["sci"], [], P).get("sci"), 1);
});

test("cascade partielle : EURL à 60 % qui détient 50 % de la SCI → 30 %", () => {
  const parts = partsReelles(["eurl", "sci"], [
    { societeId: "eurl", detenteurId: P, pourcentage: 60 },
    { societeId: "sci", detenteurId: "eurl", pourcentage: 50 },
  ], P);
  assert.ok(Math.abs(parts.get("sci")! - 0.3) < 1e-9);
});

test("verifierParticipation : boucle refusée", () => {
  const existantes: Participation[] = [{ societeId: "b", detenteurId: "a", pourcentage: 50 }];
  assert.match(verifierParticipation({ societeId: "a", detenteurId: "b", pourcentage: 10 }, existantes, P) ?? "", /boucle/i);
});

test("verifierParticipation : total au-delà de 100 % refusé, remplacement du même associé accepté", () => {
  const existantes: Participation[] = [{ societeId: "sci", detenteurId: P, pourcentage: 60 }];
  assert.match(verifierParticipation({ societeId: "sci", detenteurId: "eurl", pourcentage: 50 }, existantes, P) ?? "", /100/);
  assert.equal(verifierParticipation({ societeId: "sci", detenteurId: P, pourcentage: 90 }, existantes, P), null);
});

test("verifierParticipation : société qui se détient elle-même, pourcentage hors bornes", () => {
  assert.ok(verifierParticipation({ societeId: "sci", detenteurId: "sci", pourcentage: 10 }, [], P));
  assert.ok(verifierParticipation({ societeId: "sci", detenteurId: P, pourcentage: 0 }, [], P));
  assert.ok(verifierParticipation({ societeId: "sci", detenteurId: P, pourcentage: 120 }, [], P));
  assert.ok(verifierParticipation({ societeId: P, detenteurId: "sci", pourcentage: 10 }, [], P));
});

import { pondererPatrimoine } from "./participations";
import { Prisma } from "@/generated/prisma/client";

test("pondererPatrimoine : éléments d'une société à 50 % comptés pour moitié, Personnel intact", () => {
  const D = (n: number) => new Prisma.Decimal(n);
  const data = {
    accounts: [
      { ownerId: "sci", balanceSnapshots: [{ valuationDate: new Date(), balance: D(1000) }], holdings: [{ totalValue: D(800) }] },
      { ownerId: P, balanceSnapshots: [{ valuationDate: new Date(), balance: D(300) }], holdings: [] },
    ],
    loans: [{ ownerId: "sci", initialAmount: D(1000), schedules: [{ dueDate: new Date(), remainingAfter: D(400) }] }],
    properties: [{ ownerId: "sci", valuations: [{ valuationDate: new Date(), value: D(200000) }] }],
    otherAssets: [{ ownerId: "sci", valuations: [{ valuationDate: new Date(), value: D(50) }] }],
  };
  const r = pondererPatrimoine(data, new Map([[P, 1], ["sci", 0.5]]));
  assert.equal(Number(r.accounts[0].balanceSnapshots[0].balance), 500);
  assert.equal(Number(r.accounts[0].holdings[0].totalValue), 400);
  assert.equal(Number(r.accounts[1].balanceSnapshots[0].balance), 300);
  assert.equal(Number(r.loans[0].schedules[0].remainingAfter), 200);
  assert.equal(Number(r.loans[0].initialAmount), 500);
  assert.equal(Number(r.properties[0].valuations[0].value), 100000);
  assert.equal(Number(r.otherAssets[0].valuations[0].value), 25);
});
