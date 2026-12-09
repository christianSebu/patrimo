// Déconnexion après inactivité : la session du serveur expire après ce délai
// sans requête, et l'écran se verrouille après ce délai sans interaction.
export const DELAI_INACTIVITE_MS = 15 * 60 * 1000;

export const inactif = (derniereActivite: number, maintenant: number) => maintenant - derniereActivite >= DELAI_INACTIVITE_MS;
