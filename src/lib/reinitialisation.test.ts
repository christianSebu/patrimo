import { test } from "node:test";
import assert from "node:assert/strict";
import { DUREE_JETON_MS, adresseApp, empreinteJeton, genererJeton, jetonValide } from "./reinitialisation";

test("jeton : aléatoire, et seule son empreinte est conservée", () => {
  const a = genererJeton();
  const b = genererJeton();
  assert.notEqual(a.jeton, b.jeton);
  assert.match(a.jeton, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(a.empreinte, empreinteJeton(a.jeton));
  assert.notEqual(a.empreinte, a.jeton);
});

test("jeton valable 30 minutes", () => {
  assert.equal(DUREE_JETON_MS, 30 * 60 * 1000);
  const t0 = Date.UTC(2026, 11, 9, 10, 0);
  const expire = new Date(t0 + DUREE_JETON_MS);
  assert.equal(jetonValide(expire, t0 + 29 * 60 * 1000), true);
  assert.equal(jetonValide(expire, t0 + 30 * 60 * 1000), false);
  assert.equal(jetonValide(null, t0), false);
});

test("adresse du lien : configurée, jamais celle de la requête", () => {
  assert.equal(adresseApp({ AUTH_URL: "https://patrimo.exemple.fr/" }), "https://patrimo.exemple.fr");
  assert.equal(adresseApp({ VERCEL_PROJECT_PRODUCTION_URL: "patrimo.vercel.app" }), "https://patrimo.vercel.app");
  assert.equal(adresseApp({}), null);
});
