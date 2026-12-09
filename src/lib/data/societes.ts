import { prisma } from "@/lib/db";
import { chargerParticipations, chargerParts } from "@/lib/data/participations";
import { FORMES_SOCIETE, trierDetenteurs, type FormeSociete } from "@/lib/societes";

export class SocieteErreur extends Error {}

export const NOM_SOCIETE_MAX = 80;

export function validerSociete(x: { nom: unknown; forme: unknown }):
  | { ok: true; nom: string; forme: FormeSociete }
  | { ok: false; erreur: string } {
  const nom = typeof x.nom === "string" ? x.nom.trim() : "";
  if (!nom) return { ok: false, erreur: "Le nom de la société est obligatoire." };
  if (nom.length > NOM_SOCIETE_MAX) return { ok: false, erreur: `Nom trop long (${NOM_SOCIETE_MAX} caractères au plus).` };
  if (!FORMES_SOCIETE.includes(x.forme as FormeSociete)) return { ok: false, erreur: "Forme juridique inconnue." };
  return { ok: true, nom, forme: x.forme as FormeSociete };
}

// Sociétés avec leurs associés saisis et la part réelle de l'utilisateur.
export async function listerSocietes() {
  const [societes, participations, parts] = await Promise.all([
    prisma.owner.findMany({
      where: { type: { not: "PERSONNEL" } },
      select: { id: true, name: true, type: true, _count: { select: { accounts: true, properties: true, loans: true, otherAssets: true } } },
    }),
    chargerParticipations(),
    chargerParts(),
  ]);
  return trierDetenteurs(societes).map(({ _count, ...s }) => ({
    ...s,
    type: s.type as FormeSociete,
    nbElements: _count.accounts + _count.properties + _count.loans + _count.otherAssets,
    associes: participations.filter((p) => p.societeId === s.id).map(({ detenteurId, pourcentage }) => ({ detenteurId, pourcentage })),
    partReelle: parts.get(s.id) ?? 1,
  }));
}

function valider(x: { nom: unknown; forme: unknown }) {
  const v = validerSociete(x);
  if (!v.ok) throw new SocieteErreur(v.erreur);
  return v;
}

async function societeExistante(id: string) {
  const s = await prisma.owner.findUnique({ where: { id }, select: { type: true } });
  if (!s || s.type === "PERSONNEL") throw new SocieteErreur("Société introuvable.");
}

export async function creerSociete(x: { nom: unknown; forme: unknown }) {
  const { nom, forme } = valider(x);
  await prisma.owner.create({ data: { name: nom, type: forme } });
}

export async function modifierSociete(id: string, x: { nom: unknown; forme: unknown }) {
  const { nom, forme } = valider(x);
  await societeExistante(id);
  await prisma.owner.update({ where: { id }, data: { name: nom, type: forme } });
}

// Seulement une société vide.
export async function supprimerSociete(id: string) {
  await societeExistante(id);
  const n = await prisma.owner.findUniqueOrThrow({
    where: { id },
    select: { _count: { select: { accounts: true, properties: true, loans: true, otherAssets: true } } },
  });
  const total = n._count.accounts + n._count.properties + n._count.loans + n._count.otherAssets;
  if (total > 0) throw new SocieteErreur("Cette société détient encore des comptes, biens, crédits ou actifs : rattachez-les d'abord à un autre détenteur.");
  await prisma.owner.delete({ where: { id } });
}
