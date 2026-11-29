import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";

// Limite des essais de mot de passe par adresse IP (issue #18, repris de
// l'appli de gestion locative). Compteur en base, fiable avec plusieurs instances serverless.
// Pas de verrou par compte : mono-utilisateur, il suffirait de 5 mauvais
// essais d'un inconnu pour bloquer Christian.
const MAX_TENTATIVES = 20;
const FENETRE_MINUTES = 15;

// IP telle que transmise par Vercel, hachée avec AUTH_SECRET : la table ne
// contient jamais d'adresse IP en clair.
function cleIp(headers: Headers): string {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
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
