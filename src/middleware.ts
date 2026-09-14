import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // api/icon + manifest.webmanifest exclus : servis à un navigateur/OS pas
  // forcément authentifié (vérification d'installabilité PWA, icône iOS),
  // même logique que favicon.ico déjà exclu.
  matcher: ["/((?!api/auth|api/icon|manifest.webmanifest|_next/static|_next/image|favicon.ico).*)"],
};
