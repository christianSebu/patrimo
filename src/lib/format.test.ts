import { test } from "node:test";
import assert from "node:assert/strict";
import { formatNombre, formatPourcent } from "./format";

// Espace insécable fine (U+202F) avant % et entre milliers, comme Intl fr-FR.
const N = (s: string) => s.replace(/[  ]/g, " ");

test("nombres et pourcentages à la française", () => {
  assert.equal(N(formatNombre(2.65)), "2,65");
  assert.equal(N(formatNombre(1234.5)), "1 234,5");
  assert.equal(N(formatPourcent(10.25)), "10,25 %");
  assert.equal(N(formatPourcent(2.19)), "2,19 %");
  assert.equal(N(formatPourcent(5)), "5 %");
  assert.equal(N(formatPourcent(5.126, { decimales: 1 })), "5,1 %");
});

test("pourcentage signé : + devant les hausses, − devant les baisses, rien à zéro", () => {
  assert.equal(N(formatPourcent(5.13, { signe: true })), "+5,13 %");
  assert.equal(N(formatPourcent(-27.53, { signe: true })), "-27,53 %");
  assert.equal(N(formatPourcent(0, { signe: true })), "0 %");
});
