import { test } from "node:test";
import assert from "node:assert/strict";
import { creerPrisma, poolConfigFromUrl } from "./db";

test("sans DATABASE_URL : chargement possible, erreur claire seulement à l'usage", () => {
  const client = creerPrisma(undefined);
  assert.throws(() => client.account, /DATABASE_URL/);
});

test("connexion : TLS vérifié par défaut, désactivé seulement avec sslmode=disable (Postgres local, Docker)", () => {
  assert.deepEqual(poolConfigFromUrl("postgresql://u:p%40ss@hote.neon.tech/base?sslmode=require").ssl, { rejectUnauthorized: true });
  assert.deepEqual(poolConfigFromUrl("postgresql://u:p@db:5432/patrimo").ssl, { rejectUnauthorized: true });
  const local = poolConfigFromUrl("postgresql://u:p%40ss@db:5432/patrimo?sslmode=disable");
  assert.equal(local.ssl, false);
  assert.equal(local.password, "p@ss");
  assert.equal(local.host, "db");
});
