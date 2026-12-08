import { createHash, timingSafeEqual } from "node:crypto";

// Serveur MCP (#35) : actif seulement avec un MCP_SECRET assez long, et
// accessible seulement à qui connaît l'adresse /api/mcp/<MCP_SECRET>.
export const MCP_SECRET_LONGUEUR_MIN = 32;

const empreinte = (s: string) => createHash("sha256").update(s).digest();

// Comparaison en temps constant sur des empreintes de même longueur : ni la
// durée ni la longueur ne renseignent sur le secret.
export function secretMcpValide(segment: string, env: Record<string, string | undefined> = process.env): boolean {
  const secret = env.MCP_SECRET;
  if (!secret || secret.length < MCP_SECRET_LONGUEUR_MIN) return false;
  return timingSafeEqual(empreinte(segment), empreinte(secret));
}
