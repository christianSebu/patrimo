import { Resend } from "resend";
import { formatDate } from "@/lib/format";

// Notifications transactionnelles hors NextAuth (le provider Resend de
// next-auth ne gère que les magic links). Mono-utilisateur : toujours
// envoyé à AUTH_ALLOWED_EMAIL, pas de liste de destinataires à gérer.
const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendConsentExpiryEmail(institutionName: string, expiresAt: Date) {
  const to = process.env.AUTH_ALLOWED_EMAIL;
  if (!to) throw new Error("AUTH_ALLOWED_EMAIL manquante : destinataire inconnu.");

  // Resend ne lève pas d'erreur quand l'envoi échoue : il la renvoie (audit n° 6).
  const { error } = await resend.emails.send({
    from: process.env.AUTH_EMAIL_FROM ?? "Patrimo <onboarding@resend.dev>",
    to,
    subject: `Patrimo — le consentement bancaire ${institutionName} expire bientôt`,
    text: `Le consentement DSP2 pour ${institutionName} expire le ${formatDate(expiresAt)} (plafond légal de 90 jours).

Reconnecte cette banque depuis Patrimo (fiche d'un de ses comptes, bouton "Reconnecter cette banque", ou bannière du tableau de bord) avant cette date pour ne pas interrompre la synchronisation. L'historique déjà importé n'est jamais perdu.`,
  });
  if (error) throw new Error(`Envoi de l'e-mail impossible : ${error.message}`);
}
