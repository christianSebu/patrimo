import { Resend } from "resend";
import { formatDate } from "@/lib/format";

// Notifications transactionnelles hors NextAuth (le provider Resend de
// next-auth ne gère que les magic links). Mono-utilisateur : toujours
// envoyé à AUTH_ALLOWED_EMAIL, pas de liste de destinataires à gérer.
// Resend est facultatif : créé à l'envoi, pour que l'appli tourne sans clé
// (l'appelant journalise l'alerte non envoyée et réessaie le lendemain).
export function clientResend(env: Record<string, string | undefined> = process.env): Resend {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY manquante : e-mail non envoyé.");
  return new Resend(env.RESEND_API_KEY);
}

export async function sendConsentExpiryEmail(institutionName: string, expiresAt: Date) {
  const to = process.env.AUTH_ALLOWED_EMAIL;
  if (!to) throw new Error("AUTH_ALLOWED_EMAIL manquante : destinataire inconnu.");

  // Resend ne lève pas d'erreur quand l'envoi échoue : il la renvoie (audit n° 6).
  const { error } = await clientResend().emails.send({
    from: process.env.AUTH_EMAIL_FROM ?? "Patrimo <onboarding@resend.dev>",
    to,
    subject: `Patrimo — le consentement bancaire ${institutionName} expire bientôt`,
    text: `Le consentement DSP2 pour ${institutionName} expire le ${formatDate(expiresAt)} (plafond légal de 90 jours).

Reconnecte cette banque depuis Patrimo (fiche d'un de ses comptes, bouton "Reconnecter cette banque", ou bannière du tableau de bord) avant cette date pour ne pas interrompre la synchronisation. L'historique déjà importé n'est jamais perdu.`,
  });
  if (error) throw new Error(`Envoi de l'e-mail impossible : ${error.message}`);
}

export const resendConfigure = (env: Record<string, string | undefined> = process.env) => !!env.RESEND_API_KEY;

export async function envoyerLienReinitialisation(to: string, lien: string) {
  const { error } = await clientResend().emails.send({
    from: process.env.AUTH_EMAIL_FROM ?? "Patrimo <onboarding@resend.dev>",
    to,
    subject: "Patrimo — réinitialisation du mot de passe",
    text: `Une réinitialisation du mot de passe de Patrimo a été demandée.

Pour choisir un nouveau mot de passe (lien valable 30 minutes, une seule fois) :
${lien}

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : votre mot de passe ne change pas.`,
  });
  if (error) throw new Error(`Envoi de l'e-mail impossible : ${error.message}`);
}
