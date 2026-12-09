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
