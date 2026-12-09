// Profil (Paramètres → Profil) : prénom, nom, téléphone. Le nom affiché en bas
// du menu est « Prénom Nom ». L'email, identifiant de connexion, n'est pas
// modifiable ici (il doit rester égal à AUTH_ALLOWED_EMAIL).
const LONGUEUR_MAX = 60;

type Saisie = { prenom: unknown; nom: unknown; telephone: unknown };
type Profil = { prenom: string; nom: string; telephone: string | null; name: string };

const texte = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export function validerProfil(x: Saisie): { ok: true; data: Profil } | { ok: false; erreur: string } {
  const prenom = texte(x.prenom);
  const nom = texte(x.nom);
  const telephone = texte(x.telephone);
  if (!prenom || !nom) return { ok: false, erreur: "Le prénom et le nom sont obligatoires." };
  if (prenom.length > LONGUEUR_MAX || nom.length > LONGUEUR_MAX) return { ok: false, erreur: `${LONGUEUR_MAX} caractères au plus.` };
  // Chiffres, espaces, points, tirets, « + » en tête ; 8 à 15 chiffres (norme E.164).
  const chiffres = telephone.replace(/\D/g, "").length;
  if (telephone && (!/^\+?[\d .-]+$/.test(telephone) || chiffres < 8 || chiffres > 15)) {
    return { ok: false, erreur: "Numéro de téléphone invalide." };
  }
  return { ok: true, data: { prenom, nom, telephone: telephone || null, name: `${prenom} ${nom}` } };
}
