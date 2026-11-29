import type { NextAuthConfig } from "next-auth";

// Config edge-safe pour le middleware : pas de provider ici (Credentials
// dépend de `pg`/scrypt, incompatible avec l'Edge Runtime).
// Le reste de la config (providers) vit dans auth.ts.
export const authConfig = {
  pages: { signIn: "/connexion" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      // « / » = vitrine publique ; le tableau de bord vit sous /tableau-de-bord.
      const { pathname } = request.nextUrl;
      const isPublic = pathname === "/" || pathname.startsWith("/connexion");
      return isPublic || !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
