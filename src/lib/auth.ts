import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";
import { verifyPassword } from "@/lib/password";
import { codesFauxDepasses, limiteAtteinte, noterCodeFaux } from "@/lib/limite-debit";
import { exigeSecondFacteur, verifierSecondFacteur } from "@/lib/data/deux-facteurs";
import { verifierConnexion } from "@/lib/data/cles-acces";
import { COOKIE_DEFI, lireCookie } from "@/lib/defi-cookie";

// Double authentification : le formulaire affiche le champ code (requis) ou un
// message (invalide) selon ce code d'erreur.
class CodeRequis extends CredentialsSignin {
  code = "2fa_requis";
}
class CodeInvalide extends CredentialsSignin {
  code = "2fa_invalide";
}
class CodeBloque extends CredentialsSignin {
  code = "2fa_bloque";
}

const allowedEmail = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Mot de passe", type: "password" },
        code: { label: "Code de double authentification", type: "text" },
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

        // Après le mot de passe seulement : un mot de passe faux ne révèle pas si la 2FA existe.
        if (exigeSecondFacteur(user)) {
          const code = typeof credentials?.code === "string" ? credentials.code.trim() : "";
          if (!code) throw new CodeRequis();
          if (await codesFauxDepasses(user.id)) throw new CodeBloque();
          if (!(await verifierSecondFacteur(email, code))) {
            await noterCodeFaux(user.id);
            throw new CodeInvalide();
          }
        }

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    // Clé d'accès (empreinte, visage) : vaut à elle seule deux facteurs, pas de
    // code TOTP. Le défi vient du cookie de la requête, jamais du navigateur.
    Credentials({
      id: "cle-acces",
      credentials: { reponse: { label: "Réponse WebAuthn", type: "text" } },
      async authorize(credentials, request) {
        if (await limiteAtteinte(request.headers)) return null;
        const defi = lireCookie(request.headers.get("cookie"), COOKIE_DEFI);
        if (!defi || typeof credentials?.reponse !== "string") return null;
        let reponse;
        try {
          reponse = JSON.parse(credentials.reponse);
        } catch {
          return null;
        }
        return verifierConnexion(reponse, defi);
      },
    }),
  ],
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
