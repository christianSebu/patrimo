import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";

// Audit n° 12 : le jeton d'Enable Banking est signé avec node:crypto, sans
// bibliothèque. Il doit rester un JWT RS256 valide, avec le kid de l'application.
test("jeton Enable Banking : JWT RS256 signé, vérifiable avec la clé publique", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  process.env.ENABLE_BANKING_PRIVATE_KEY_B64 = Buffer.from(
    privateKey.export({ type: "pkcs8", format: "pem" }).toString()
  ).toString("base64");
  process.env.ENABLE_BANKING_APP_ID = "app-test";
  const { jetonEnableBanking } = await import("./client");

  const [entete, corps, signature] = jetonEnableBanking().split(".");
  const lire = (partie: string) => JSON.parse(Buffer.from(partie, "base64url").toString());
  assert.deepEqual(lire(entete), { typ: "JWT", alg: "RS256", kid: "app-test" });
  const contenu = lire(corps);
  assert.equal(contenu.iss, "enablebanking.com");
  assert.equal(contenu.aud, "api.enablebanking.com");
  assert.equal(contenu.exp - contenu.iat, 3600);
  assert.ok(verify("RSA-SHA256", Buffer.from(`${entete}.${corps}`), publicKey, Buffer.from(signature, "base64url")));
});
