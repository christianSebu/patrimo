import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

// Double authentification par code à 6 chiffres (RFC 6238 : HMAC-SHA1, pas de
// 30 s). Écrit avec node:crypto, testé contre les vecteurs de la RFC.
const PAS_SECONDES = 30;
const CHIFFRES = 6;
const ALPHABET_B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(b: Buffer): string {
  let bits = 0;
  let valeur = 0;
  let sortie = "";
  for (const octet of b) {
    valeur = (valeur << 8) | octet;
    bits += 8;
    while (bits >= 5) {
      sortie += ALPHABET_B32[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += ALPHABET_B32[(valeur << (5 - bits)) & 31];
  return sortie;
}

export function base32Decode(s: string): Buffer {
  const propre = s.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let valeur = 0;
  const octets: number[] = [];
  for (const c of propre) {
    const i = ALPHABET_B32.indexOf(c);
    if (i < 0) throw new Error("Clé base32 invalide.");
    valeur = (valeur << 5) | i;
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(octets);
}

export const pasCourant = (ms: number) => Math.floor(ms / 1000 / PAS_SECONDES);

export function codeTotp(secret: Buffer, pas: number): string {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = createHmac("sha1", secret).update(compteur).digest();
  const decalage = h[h.length - 1] & 0x0f;
  const nombre = (h.readUInt32BE(decalage) & 0x7fffffff) % 10 ** CHIFFRES;
  return String(nombre).padStart(CHIFFRES, "0");
}

// Pas accepté (tolérance ±1 pour le décalage d'horloge), ou null. Un code d'un
// pas déjà utilisé (≤ dernierPas) est refusé : pas de rejeu.
export function verifierTotp(secret: Buffer, code: string, ms: number, dernierPas: number | null): number | null {
  const saisi = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(saisi)) return null;
  const courant = pasCourant(ms);
  for (const pas of [courant - 1, courant, courant + 1]) {
    if (dernierPas !== null && pas <= dernierPas) continue;
    if (codeTotp(secret, pas) === saisi) return pas;
  }
  return null;
}

export const genererSecret = () => randomBytes(20);

export const urlOtpauth = (email: string, secretB32: string) =>
  `otpauth://totp/Patrimo:${encodeURIComponent(email)}?secret=${secretB32}&issuer=Patrimo`;

// Codes de secours : sans caractères ambigus (0/O, 1/I/L), usage unique.
const ALPHABET_SECOURS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function genererCodesSecours(n = 10): string[] {
  const codes = new Set<string>();
  while (codes.size < n) codes.add(Array.from({ length: 10 }, () => ALPHABET_SECOURS[randomInt(ALPHABET_SECOURS.length)]).join(""));
  return [...codes];
}

export const empreinteCodeSecours = (code: string) =>
  createHash("sha256").update(code.toUpperCase().replace(/[\s-]/g, "")).digest("hex");
