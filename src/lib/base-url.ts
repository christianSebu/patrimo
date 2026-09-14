import { headers } from "next/headers";

// Construit l'URL de base du déploiement courant à partir des en-têtes de la
// requête — utilisé pour bâtir le redirect_uri des flows Enable Banking
// (connexion initiale et reconnexion).
export async function getBaseUrl() {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
