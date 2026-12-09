// Périmètre d'affichage (paramètre ?vue= et colonne `vue` des plafonds de
// budget) : tout, le personnel, ou toutes les sociétés.
export type Vue = "CONSOLIDE" | "PERSONNEL" | "PROFESSIONNEL";

const LIBELLES: Record<Vue, string> = { CONSOLIDE: "Consolidé", PERSONNEL: "Personnel", PROFESSIONNEL: "Professionnel" };

export function lireVue(param: string | undefined, defaut: Vue = "CONSOLIDE"): Vue {
  return param && param in LIBELLES ? (param as Vue) : defaut;
}

export function optionsVues(): { valeur: Vue; libelle: string }[] {
  return (Object.keys(LIBELLES) as Vue[]).map((valeur) => ({ valeur, libelle: LIBELLES[valeur] }));
}

export const libelleVue = (vue: string) => LIBELLES[vue as Vue] ?? vue;
