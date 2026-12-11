import { test } from "node:test";
import assert from "node:assert/strict";
import { validerInstallation } from "./installation";

const env = { INSTALL_TOKEN: "jeton-installation-tres-long-0123", AUTH_ALLOWED_EMAIL: "Moi@Exemple.fr" };
const saisie = { jeton: "jeton-installation-tres-long-0123", email: " moi@exemple.fr ", motDePasse: "motdepasse-solide", confirmation: "motdepasse-solide" };

test("installation : jeton, email autorisé et mot de passe confirmé → compte à créer", () => {
  assert.deepEqual(validerInstallation(saisie, env), { ok: true, email: "moi@exemple.fr" });
});

test("installation : jeton absent, trop court ou faux → refus", () => {
  assert.equal(validerInstallation(saisie, { AUTH_ALLOWED_EMAIL: "moi@exemple.fr" }).ok, false);
  assert.equal(validerInstallation({ ...saisie, jeton: "court" }, { ...env, INSTALL_TOKEN: "court" }).ok, false);
  assert.equal(validerInstallation({ ...saisie, jeton: "jeton-installation-tres-long-0124" }, env).ok, false);
});

test("installation : autre email que AUTH_ALLOWED_EMAIL, email invalide, mot de passe court ou non confirmé → refus", () => {
  assert.equal(validerInstallation({ ...saisie, email: "autre@exemple.fr" }, env).ok, false);
  assert.equal(validerInstallation({ ...saisie, email: "pas-un-email" }, { INSTALL_TOKEN: env.INSTALL_TOKEN }).ok, false);
  assert.equal(validerInstallation({ ...saisie, motDePasse: "court", confirmation: "court" }, env).ok, false);
  assert.equal(validerInstallation({ ...saisie, confirmation: "autre-chose-encore" }, env).ok, false);
});
