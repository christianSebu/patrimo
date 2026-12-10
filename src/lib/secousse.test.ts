import { test } from "node:test";
import assert from "node:assert/strict";
import { detecteurSecousse } from "./secousse";

const G = 9.81;
// Rafale d'échantillons (60 Hz) autour d'un pic de secousse à l'instant t.
function secousse(d: (a: { x: number; y: number; z: number }, t: number) => boolean, t: number) {
  let declenche = false;
  for (let i = 0; i < 6; i++) declenche = d({ x: 25, y: 0, z: G }, t + i * 16) || declenche;
  return declenche;
}

test("trois secousses en moins de 2 s : masquage", () => {
  const d = detecteurSecousse();
  assert.equal(secousse(d, 0), false);
  assert.equal(secousse(d, 500), false);
  assert.equal(secousse(d, 1000), true);
});

test("plusieurs échantillons d'une même secousse ne comptent qu'une fois", () => {
  const d = detecteurSecousse();
  let declenche = false;
  for (let t = 0; t < 200; t += 16) declenche = d({ x: 25, y: 0, z: G }, t) || declenche;
  assert.equal(declenche, false);
});

test("secousses trop espacées : rien", () => {
  const d = detecteurSecousse();
  secousse(d, 0);
  secousse(d, 1200);
  assert.equal(secousse(d, 2400), false);
});

test("marche (pics modérés à chaque pas) : rien", () => {
  const d = detecteurSecousse();
  let declenche = false;
  for (let t = 0; t < 20_000; t += 16) {
    const pas = (t % 500) < 80 ? 6 : 0; // 2 pas par seconde, +6 m/s²
    declenche = d({ x: 1, y: G + pas, z: 1 }, t) || declenche;
  }
  assert.equal(declenche, false);
});

test("pause après un déclenchement", () => {
  const d = detecteurSecousse();
  secousse(d, 0); secousse(d, 400);
  assert.equal(secousse(d, 800), true);
  secousse(d, 1200); secousse(d, 1600);
  assert.equal(secousse(d, 2000), false);
  secousse(d, 4000); secousse(d, 4400);
  assert.equal(secousse(d, 4800), true);
});

test("capteur sans valeurs (null) : ignoré", () => {
  const d = detecteurSecousse();
  assert.equal(d({ x: null, y: null, z: null }, 0), false);
});
