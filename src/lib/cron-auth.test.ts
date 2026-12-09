import { test } from "node:test";
import assert from "node:assert/strict";
import { cronAutorise } from "./cron-auth";

const env = { CRON_SECRET: "s".repeat(40) };

test("cron : bon jeton accepté", () => {
  assert.equal(cronAutorise(`Bearer ${"s".repeat(40)}`, env), true);
});

test("cron : jeton faux, d'une autre longueur, absent ou sans « Bearer » refusé", () => {
  assert.equal(cronAutorise(`Bearer ${"t".repeat(40)}`, env), false);
  assert.equal(cronAutorise("Bearer s", env), false);
  assert.equal(cronAutorise(null, env), false);
  assert.equal(cronAutorise("s".repeat(40), env), false);
});

test("cron : fermé sans CRON_SECRET configuré", () => {
  assert.equal(cronAutorise("Bearer ", {}), false);
  assert.equal(cronAutorise("Bearer undefined", {}), false);
});
