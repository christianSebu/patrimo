import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base32Decode,
  base32Encode,
  codeTotp,
  empreinteCodeSecours,
  genererCodesSecours,
  pasCourant,
  urlOtpauth,
  verifierTotp,
} from "./totp";

const SECRET_RFC = Buffer.from("12345678901234567890", "ascii");

test("RFC 6238 (SHA1) : 6 derniers chiffres des vecteurs officiels", () => {
  const cas: [number, string][] = [
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
    [2000000000, "279037"],
  ];
  for (const [t, attendu] of cas) assert.equal(codeTotp(SECRET_RFC, pasCourant(t * 1000)), attendu, `T=${t}`);
});

test("base32 : aller-retour et décodage tolérant (minuscules, espaces)", () => {
  const b = Buffer.from("bonjour patrimo");
  assert.deepEqual(base32Decode(base32Encode(b)), b);
  assert.deepEqual(base32Decode(base32Encode(b).toLowerCase().replace(/(.{4})/g, "$1 ")), b);
});

test("verifierTotp : pas voisin accepté, deux pas d'écart refusé", () => {
  const ms = 1_700_000_000_000;
  const pas = pasCourant(ms);
  assert.equal(verifierTotp(SECRET_RFC, codeTotp(SECRET_RFC, pas - 1), ms, null), pas - 1);
  assert.equal(verifierTotp(SECRET_RFC, codeTotp(SECRET_RFC, pas + 1), ms, null), pas + 1);
  assert.equal(verifierTotp(SECRET_RFC, codeTotp(SECRET_RFC, pas - 2), ms, null), null);
});

test("verifierTotp : un code déjà utilisé est refusé (anti-rejeu)", () => {
  const ms = 1_700_000_000_000;
  const pas = pasCourant(ms);
  const code = codeTotp(SECRET_RFC, pas);
  assert.equal(verifierTotp(SECRET_RFC, code, ms, null), pas);
  assert.equal(verifierTotp(SECRET_RFC, code, ms, pas), null);
});

test("verifierTotp : code non numérique ou de mauvaise longueur refusé", () => {
  assert.equal(verifierTotp(SECRET_RFC, "abcdef", 1_700_000_000_000, null), null);
  assert.equal(verifierTotp(SECRET_RFC, "12345", 1_700_000_000_000, null), null);
});

test("codes de secours : 10 codes distincts de 10 caractères sans ambiguïté", () => {
  const codes = genererCodesSecours();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const c of codes) assert.match(c, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/);
});

test("empreinte d'un code de secours : insensible aux tirets, espaces et minuscules", () => {
  assert.equal(empreinteCodeSecours("ab12-cd34 ef"), empreinteCodeSecours("AB12CD34EF"));
});

test("urlOtpauth : émetteur Patrimo et email encodé", () => {
  assert.equal(urlOtpauth("moi@exemple.fr", "ABC"), "otpauth://totp/Patrimo:moi%40exemple.fr?secret=ABC&issuer=Patrimo");
});
