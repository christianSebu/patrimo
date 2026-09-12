import type { NextAuthConfig } from "next-auth";

// Config edge-safe pour le middleware : pas d'adaptateur ni de provider ici
// (l'adaptateur Prisma dépend de `pg`, incompatible avec l'Edge Runtime).
// Le reste de la config (adapter, providers) vit dans auth.ts.
export const authConfig = {
  pages: { signIn: "/connexion", verifyRequest: "/connexion/verification" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isPublic = request.nextUrl.pathname.startsWith("/connexion");
      return isPublic || !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
