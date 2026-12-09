import { createHash, timingSafeEqual } from "node:crypto";

const empreinte = (s: string) => createHash("sha256").update(s).digest();

// Tâches planifiées : Vercel envoie « Authorization: Bearer $CRON_SECRET ».
// Fermé sans secret configuré ; comparaison en temps constant (empreintes de
// même longueur), comme pour le MCP.
export function cronAutorise(authorization: string | null, env: Record<string, string | undefined> = process.env): boolean {
  const secret = env.CRON_SECRET;
  if (!secret || !authorization?.startsWith("Bearer ")) return false;
  return timingSafeEqual(empreinte(authorization.slice("Bearer ".length)), empreinte(secret));
}
