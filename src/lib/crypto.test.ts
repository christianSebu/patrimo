import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decrypt, encrypt } from "./crypto";

function avecCle(cle: string, f: () => void) {
  const avant = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = cle;
  try {
    f();
  } finally {
    process.env.ENCRYPTION_KEY = avant;
  }
}

test("ENCRYPTION_KEY en base64 (32 octets) ou en hexadécimal (64 caractères, générateur Vercel)", () => {
  const octets = randomBytes(32);
  avecCle(octets.toString("base64"), () => assert.equal(decrypt(encrypt("FR76 test")), "FR76 test"));
  // Même clé, deux écritures : un chiffré de l'une se lit avec l'autre.
  let chiffre = "";
  avecCle(octets.toString("hex"), () => (chiffre = encrypt("FR76 test")));
  avecCle(octets.toString("base64"), () => assert.equal(decrypt(chiffre), "FR76 test"));
});

test("ENCRYPTION_KEY de mauvaise taille : erreur explicite", () => {
  avecCle("trop-court", () => assert.throws(() => encrypt("x"), /32 octets/));
});
