import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { envoyerLienReinitialisation } from "@/lib/email";
import { DUREE_JETON_MS, adresseApp, empreinteJeton, genererJeton, jetonValide } from "@/lib/reinitialisation";

// Envoie le lien seulement au compte autorisé ; ne dit jamais à l'appelant si
// l'email existe (même réponse dans tous les cas).
export async function demanderReinitialisation(emailSaisi: string) {
  const email = emailSaisi.trim().toLowerCase();
  const autorise = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();
  const adresse = adresseApp();
  if (!email || (autorise && email !== autorise) || !adresse) return;
  const user = await prisma.authUser.findUnique({ where: { email }, select: { id: true } });
  if (!user) return;
  const { jeton, empreinte } = genererJeton();
  await prisma.authUser.update({ where: { id: user.id }, data: { reinitEmpreinte: empreinte, reinitExpire: new Date(Date.now() + DUREE_JETON_MS) } });
  try {
    await envoyerLienReinitialisation(email, `${adresse}/connexion/reinitialiser?jeton=${jeton}`);
  } catch (e) {
    console.error("[reinitialisation] e-mail non envoyé :", e instanceof Error ? e.message : e);
  }
}

export class ReinitialisationErreur extends Error {}

// Usage unique : le jeton est effacé avec le changement de mot de passe. La
// double authentification reste active.
export async function reinitialiserMotDePasse(jeton: string, motDePasse: string) {
  if (motDePasse.length < 8) throw new ReinitialisationErreur("Le mot de passe doit faire au moins 8 caractères.");
  const user = await prisma.authUser.findUnique({ where: { reinitEmpreinte: empreinteJeton(jeton) } });
  if (!user || !jetonValide(user.reinitExpire, Date.now())) {
    throw new ReinitialisationErreur("Lien invalide ou expiré : refaites une demande.");
  }
  await prisma.authUser.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(motDePasse), reinitEmpreinte: null, reinitExpire: null },
  });
}
