import { createHash, timingSafeEqual } from "node:crypto";

// Premier lancement d'une instance (#43) : création du compte dans le
// navigateur, protégée par INSTALL_TOKEN (saisi au déploiement) en plus de
// AUTH_ALLOWED_EMAIL. Logique pure ; la page se ferme dès qu'un compte existe.
export const JETON_MIN = 16;

const empreinte = (s: string) => createHash("sha256").update(s).digest();

type Saisie = { jeton: string; email: string; motDePasse: string; confirmation: string };

export function validerInstallation(
  s: Saisie,
  env: Record<string, string | undefined> = process.env
): { ok: true; email: string } | { ok: false; erreur: string } {
  const attendu = env.INSTALL_TOKEN ?? "";
  // Comparaison en temps constant (empreintes de même longueur).
  if (attendu.length < JETON_MIN || !timingSafeEqual(empreinte(s.jeton), empreinte(attendu))) {
    return { ok: false, erreur: "Jeton d'installation incorrect." };
  }
  const email = s.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, erreur: "Adresse email invalide." };
  const autorise = env.AUTH_ALLOWED_EMAIL?.trim().toLowerCase();
  if (autorise && email !== autorise) return { ok: false, erreur: "Utilisez l'adresse indiquée dans AUTH_ALLOWED_EMAIL." };
  if (s.motDePasse.length < 8) return { ok: false, erreur: "Le mot de passe doit faire au moins 8 caractères." };
  if (s.motDePasse !== s.confirmation) return { ok: false, erreur: "La confirmation ne correspond pas." };
  return { ok: true, email };
}
