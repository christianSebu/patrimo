import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_CODES_FAUX, codesFauxBloquent } from "./limite-debit";

test("2FA : 5 codes faux en 15 minutes bloquent l'étape du code", () => {
  assert.equal(MAX_CODES_FAUX, 5);
  assert.equal(codesFauxBloquent(4), false);
  assert.equal(codesFauxBloquent(5), true);
});

test("adresse du client : en-têtes lus seulement sur Vercel ; ailleurs, une seule clé (en-têtes falsifiables)", async () => {
  const { adresseClient } = await import("./limite-debit");
  const h = (ip: string) => new Headers({ "x-real-ip": ip, "x-forwarded-for": `${ip}, 10.0.0.1` });
  assert.equal(adresseClient(h("1.2.3.4"), { VERCEL: "1" }), "1.2.3.4");
  assert.equal(adresseClient(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }), { VERCEL: "1" }), "5.6.7.8");
  assert.equal(adresseClient(h("1.2.3.4"), {}), adresseClient(h("9.9.9.9"), {}));
});
