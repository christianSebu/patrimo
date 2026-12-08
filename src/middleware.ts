import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // api/icon + manifest.webmanifest exclus : servis à un navigateur/OS pas
  // forcément authentifié (vérification d'installabilité PWA, icône iOS),
  // même logique que favicon.ico déjà exclu. api/cron exclu de la même
  // façon : appelé par le scheduler Vercel (pas de session), protégé par
  // CRON_SECRET dans la route elle-même plutôt que par ce middleware.
  // sw.js (service worker des alertes, #36) : chargé par le navigateur, sans session.
  // api/mcp (#35) : appelé par Claude, protégé par MCP_SECRET dans la route.
  // .well-known, register, authorize, token : adresses de découverte OAuth que
  // Claude sonde ; redirigées vers /connexion, elles lui faisaient croire à un
  // service OAuth. Hors middleware, elles répondent 404 (pas d'OAuth ici).
  matcher: [
    "/((?!api/auth|api/icon|api/cron|api/mcp|\\.well-known|register|authorize|token|manifest.webmanifest|sw.js|_next/static|_next/image|favicon.ico).*)",
  ],
};
