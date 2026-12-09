import { createHash, randomBytes } from "node:crypto";

// Mot de passe oublié : lien envoyé par email, valable 30 minutes et une seule
// fois. Seule l'empreinte du jeton est enregistrée, comme un mot de passe.
export const DUREE_JETON_MS = 30 * 60 * 1000;

export const empreinteJeton = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

export function genererJeton() {
  const jeton = randomBytes(32).toString("base64url");
  return { jeton, empreinte: empreinteJeton(jeton) };
}

export const jetonValide = (expire: Date | null, maintenant: number) => !!expire && maintenant < expire.getTime();

// Adresse de l'appli pour le lien : configurée (AUTH_URL) ou fournie par
// Vercel, jamais l'en-tête Host de la requête (qu'un attaquant pourrait
// falsifier pour recevoir le jeton sur son propre site).
export function adresseApp(env: Record<string, string | undefined> = process.env): string | null {
  if (env.AUTH_URL) return env.AUTH_URL.replace(/\/+$/, "");
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return null;
}
