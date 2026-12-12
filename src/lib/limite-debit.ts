import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";

// Limite des essais de mot de passe par adresse IP (issue #18). Compteur en
// base, fiable avec plusieurs instances serverless.
// Pas de verrou par compte sur le mot de passe : il suffirait de 5 mauvais
// essais d'un inconnu pour bloquer le propriétaire. Le verrou par compte ne
// porte que sur les codes de double authentification (plus bas).
const MAX_TENTATIVES = 20;
const FENETRE_MINUTES = 15;

// IP transmise par Vercel, qui écrase ces en-têtes. Ailleurs (Docker), c'est le
// visiteur qui les écrit : une fausse IP par essai contournerait la limite, donc
// une seule clé pour toute l'instance (un attaquant peut alors bloquer la
// connexion 15 minutes, mais plus essayer sans fin).
export function adresseClient(headers: Headers, env: Record<string, string | undefined> = process.env): string {
  if (!env.VERCEL) return "hors-vercel";
  return headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
}

// Hachée avec AUTH_SECRET : la table ne contient jamais d'adresse IP en clair.
function cleIp(headers: Headers): string {
  const ip = adresseClient(headers);
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}:${ip}`).digest("hex").slice(0, 32);
}

// Enregistre une tentative et indique si la limite est dépassée.
export async function limiteAtteinte(headers: Headers): Promise<boolean> {
  const cle = cleIp(headers);
  const depuis = new Date(Date.now() - FENETRE_MINUTES * 60_000);
  const [recentes] = await Promise.all([
    prisma.tentativeAcces.count({ where: { cle, createdAt: { gte: depuis } } }),
    // Ménage au fil de l'eau plutôt qu'un cron : rien n'est utile au-delà d'un jour.
    prisma.tentativeAcces.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3_600_000) } } }),
  ]);
  if (recentes >= MAX_TENTATIVES) return true;
  await prisma.tentativeAcces.create({ data: { cle } });
  return false;
}

// Codes de double authentification faux, comptés par compte (toutes adresses
// IP confondues) : seul quelqu'un qui connaît déjà le mot de passe atteint
// l'étape du code, donc ce blocage ne peut pas servir à bloquer le propriétaire.
export const MAX_CODES_FAUX = 5;
export const codesFauxBloquent = (nbRecents: number) => nbRecents >= MAX_CODES_FAUX;

const cleCompte = (userId: string) => `2fa:${userId}`;

export async function codesFauxDepasses(userId: string): Promise<boolean> {
  const depuis = new Date(Date.now() - FENETRE_MINUTES * 60_000);
  return codesFauxBloquent(await prisma.tentativeAcces.count({ where: { cle: cleCompte(userId), createdAt: { gte: depuis } } }));
}

export async function noterCodeFaux(userId: string) {
  await prisma.tentativeAcces.create({ data: { cle: cleCompte(userId) } });
}
