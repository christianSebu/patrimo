import NextAuth from "next-auth";
import Resend from "next-auth/providers/resend";
import type { Adapter } from "next-auth/adapters";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";

// Adaptateur minimal pour le provider Email/Resend (magic link) — voir
// prisma/schema.prisma pour l'explication du choix d'un adaptateur custom
// plutôt que @auth/prisma-adapter. Stratégie de session JWT : pas besoin
// d'implémenter les méthodes Session/Account (OAuth) de l'interface Adapter.
function buildAdapter(): Adapter {
  return {
    async createVerificationToken({ identifier, token, expires }) {
      return prisma.authVerificationToken.create({
        data: { identifier, token, expires },
      });
    },
    async useVerificationToken({ identifier, token }) {
      try {
        return await prisma.authVerificationToken.delete({
          where: { identifier_token: { identifier, token } },
        });
      } catch {
        // déjà consommé ou expiré
        return null;
      }
    },
    async getUser(id) {
      return prisma.authUser.findUnique({ where: { id } });
    },
    async getUserByEmail(email) {
      return prisma.authUser.findUnique({ where: { email } });
    },
    async createUser(user) {
      return prisma.authUser.create({
        data: {
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified,
        },
      });
    },
    async updateUser(user) {
      return prisma.authUser.update({
        where: { id: user.id },
        data: {
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified,
        },
      });
    },
  } as Adapter;
}

const allowedEmail = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  adapter: buildAdapter(),
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.AUTH_EMAIL_FROM ?? "Patrimo <onboarding@resend.dev>",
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
