// Clés d'accès (WebAuthn) : site et origine attendus, toujours depuis la
// configuration (jamais depuis la requête). Une clé est liée à ce domaine.
export function siteWebAuthn(env: Record<string, string | undefined> = process.env): { rpID: string; origine: string } | null {
  const adresse = env.AUTH_URL
    ? env.AUTH_URL.replace(/\/+$/, "")
    : env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : null;
  if (!adresse) return null;
  const url = new URL(adresse);
  return { rpID: url.hostname, origine: url.origin };
}

// Nom proposé pour un appareil enregistré (modifiable par l'utilisateur).
export function nomAppareil(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (ua.includes("iphone")) return "iPhone";
  if (ua.includes("ipad")) return "iPad";
  if (ua.includes("android")) return "Android";
  if (ua.includes("windows")) return "Windows";
  if (ua.includes("macintosh") || ua.includes("mac os")) return "Mac";
  if (ua.includes("linux")) return "Linux";
  return "Appareil";
}
