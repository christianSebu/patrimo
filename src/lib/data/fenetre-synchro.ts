// Profondeur demandée à la banque à chaque synchro. Un an au premier
// chargement d'un compte ; ensuite 45 jours suffisent (synchro quotidienne)
// et évitent le refus de BoursoBank / Crédit Agricole au-delà de 90 jours
// sans authentification récente.
export const PROFONDEUR_PREMIER_CHARGEMENT_JOURS = 365;
export const PROFONDEUR_QUOTIDIENNE_JOURS = 45;

export function profondeurSynchro(nbTransactionsEnBase: number, complet = false): number {
  return complet || nbTransactionsEnBase === 0 ? PROFONDEUR_PREMIER_CHARGEMENT_JOURS : PROFONDEUR_QUOTIDIENNE_JOURS;
}
