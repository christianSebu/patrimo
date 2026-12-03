import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // api/icon + manifest.webmanifest exclus : servis à un navigateur/OS pas
  // forcément authentifié (vérification d'installabilité PWA, icône iOS),
  // même logique que favicon.ico déjà exclu. api/cron exclu de la même
  // façon : appelé par le scheduler Vercel (pas de session), protégé par
  // CRON_SECRET dans la route elle-même plutôt que par ce middleware.
  matcher: [
    "/((?!api/auth|api/icon|api/cron|manifest.webmanifest|_next/static|_next/image|favicon.ico).*)",
  ],
};
