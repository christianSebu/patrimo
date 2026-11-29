import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";
import { verifyPassword } from "@/lib/password";
import { limiteAtteinte } from "@/lib/limite-debit";

const allowedEmail = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials, request) {
        const email = typeof credentials?.email === "string" ? credentials.email.toLowerCase() : null;
        const password = typeof credentials?.password === "string" ? credentials.password : null;
        if (!email || !password) return null;
        // Avant toute vérification du compte : 20 essais / 15 min par IP (issue #18).
        if (await limiteAtteinte(request.headers)) return null;

        const user = await prisma.authUser.findUnique({ where: { email } });
        if (!user?.passwordHash) return null;

        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    ...authConfig.callbacks,
    // Usage strictement personnel, mono-utilisateur (spec §0.1) : seule
    // l'adresse configurée dans AUTH_ALLOWED_EMAIL peut se connecter.
    async signIn({ user }) {
      if (!allowedEmail) return true;
      return user.email?.toLowerCase() === allowedEmail;
    },
  },
});
