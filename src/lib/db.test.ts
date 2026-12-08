import { test } from "node:test";
import assert from "node:assert/strict";
import { creerPrisma } from "./db";

test("sans DATABASE_URL : chargement possible, erreur claire seulement à l'usage", () => {
  const client = creerPrisma(undefined);
  assert.throws(() => client.account, /DATABASE_URL/);
});
