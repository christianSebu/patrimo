import type { OwnerType } from "@/generated/prisma/enums";

// Détenteurs : Personnel (unique) et les sociétés que l'utilisateur déclare,
// par forme juridique. Module pur, utilisable côté client.
export const FORMES_SOCIETE = ["SCI", "EURL", "SARL", "SASU", "SAS", "EI", "AUTRE"] as const satisfies readonly OwnerType[];
export type FormeSociete = (typeof FORMES_SOCIETE)[number];

export const LIBELLES_FORME: Record<OwnerType, string> = {
  PERSONNEL: "Personnel",
  SCI: "SCI",
  EURL: "EURL",
  SARL: "SARL",
  SASU: "SASU",
  SAS: "SAS",
  EI: "EI",
  AUTRE: "Autre",
};

export const estSociete = (type: OwnerType) => type !== "PERSONNEL";

export function libelleDetenteur(o: { name: string; type: OwnerType }): string {
  return estSociete(o.type) ? `${LIBELLES_FORME[o.type]} — ${o.name}` : "Personnel";
}

const rang = (t: OwnerType) => (t === "PERSONNEL" ? -1 : FORMES_SOCIETE.indexOf(t as FormeSociete));

export function trierDetenteurs<T extends { name: string; type: OwnerType }>(liste: T[]): T[] {
  return [...liste].sort((a, b) => rang(a.type) - rang(b.type) || a.name.localeCompare(b.name, "fr"));
}
