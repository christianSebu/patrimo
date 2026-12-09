import type { OwnerType } from "@/generated/prisma/enums";
import { estSociete, libelleDetenteur, trierDetenteurs } from "@/lib/societes";

// Périmètre d'affichage (paramètre ?vue= et colonne `vue` des plafonds de
// budget) : tout, le personnel, toutes les sociétés, ou une société.
export type Vue = "CONSOLIDE" | "PERSONNEL" | "PROFESSIONNEL" | `SOCIETE:${string}`;
export type SocieteVue = { id: string; name: string; type: OwnerType };

const FIXES: Record<"CONSOLIDE" | "PERSONNEL" | "PROFESSIONNEL", string> = {
  CONSOLIDE: "Consolidé",
  PERSONNEL: "Personnel",
  PROFESSIONNEL: "Professionnel",
};

export const vueSociete = (id: string): Vue => `SOCIETE:${id}`;
export const idSocieteDeVue = (v: string): string | null => (v.startsWith("SOCIETE:") ? v.slice("SOCIETE:".length) || null : null);

// Vue inconnue, société supprimée ou détenteur Personnel → vue par défaut.
export function lireVue(param: string | undefined, societes: SocieteVue[], defaut: Vue = "CONSOLIDE"): Vue {
  if (!param) return defaut;
  if (param in FIXES) return param as Vue;
  const id = idSocieteDeVue(param);
  return id && societes.some((s) => s.id === id && estSociete(s.type)) ? vueSociete(id) : defaut;
}

export function optionsVues(societes: SocieteVue[]): { valeur: Vue; libelle: string }[] {
  const pro = trierDetenteurs(societes.filter((s) => estSociete(s.type)));
  return [
    { valeur: "CONSOLIDE", libelle: FIXES.CONSOLIDE },
    { valeur: "PERSONNEL", libelle: FIXES.PERSONNEL },
    ...(pro.length ? [{ valeur: "PROFESSIONNEL" as Vue, libelle: FIXES.PROFESSIONNEL }] : []),
    ...pro.map((s) => ({ valeur: vueSociete(s.id), libelle: libelleDetenteur(s) })),
  ];
}

export function libelleVue(vue: string, societes: SocieteVue[]): string {
  if (vue in FIXES) return FIXES[vue as keyof typeof FIXES];
  const societe = societes.find((s) => s.id === idSocieteDeVue(vue));
  return societe ? libelleDetenteur(societe) : "Société supprimée";
}
