import type { NextAuthConfig } from "next-auth";

// Config edge-safe pour le middleware : pas de provider ici (Credentials
// dépend de `pg`/scrypt, incompatible avec l'Edge Runtime).
// Le reste de la config (providers) vit dans auth.ts.
export const authConfig = {
  pages: { signIn: "/connexion" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isPublic = request.nextUrl.pathname.startsWith("/connexion");
      return isPublic || !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
