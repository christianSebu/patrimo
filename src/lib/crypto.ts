import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// AES-256-GCM pour les données sensibles stockées en base (IBAN — §3.3).
// L'access_token GoCardless n'est volontairement jamais persisté : il est
// éphémère (24h) et refetché à la demande, ce qui évite d'avoir à le
// chiffrer/déchiffrer pour un gain de sécurité nul (rien de stocké = rien
// à protéger côté DB).

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) throw new Error("ENCRYPTION_KEY manquante dans l'environnement.");
  // Base64 (README) ou hexadécimal de 64 caractères (générateur proposé par le bouton Vercel).
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("ENCRYPTION_KEY doit décoder en exactement 32 octets (AES-256) — générer via crypto.randomBytes(32).toString('base64') ou 64 caractères hexadécimaux.");
  }
  return key;
}

// Format stocké : base64(iv) + "." + base64(authTag) + "." + base64(ciphertext)
export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${authTag.toString("base64")}.${ciphertext.toString("base64")}`;
}

export function decrypt(stored: string): string {
  const [ivB64, authTagB64, ciphertextB64] = stored.split(".");
  if (!ivB64 || !authTagB64 || !ciphertextB64) {
    throw new Error("Format de donnée chiffrée invalide.");
  }
  const key = getKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(authTagB64, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertextB64, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}
