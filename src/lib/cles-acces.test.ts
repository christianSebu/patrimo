import { test } from "node:test";
import assert from "node:assert/strict";
import { nomAppareil, siteWebAuthn } from "./cles-acces";

test("site WebAuthn : adresse configurée ou de production Vercel, localhost en développement", () => {
  assert.deepEqual(siteWebAuthn({ AUTH_URL: "https://patrimo.exemple.fr/" }), { rpID: "patrimo.exemple.fr", origine: "https://patrimo.exemple.fr" });
  assert.deepEqual(siteWebAuthn({ VERCEL_PROJECT_PRODUCTION_URL: "patrimo.vercel.app" }), { rpID: "patrimo.vercel.app", origine: "https://patrimo.vercel.app" });
  assert.deepEqual(siteWebAuthn({ NODE_ENV: "development" }), { rpID: "localhost", origine: "http://localhost:3000" });
  assert.equal(siteWebAuthn({ NODE_ENV: "production" }), null);
});

test("nom d'appareil proposé d'après le navigateur", () => {
  assert.equal(nomAppareil("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "iPhone");
  assert.equal(nomAppareil("Mozilla/5.0 (Linux; Android 15; Pixel 9)"), "Android");
  assert.equal(nomAppareil("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "Windows");
  assert.equal(nomAppareil("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)"), "Mac");
  assert.equal(nomAppareil(""), "Appareil");
});
