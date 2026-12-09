import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { partsReelles, verifierParticipation, type Participation } from "@/lib/participations";

export async function chargerParticipations(): Promise<Participation[]> {
  try {
    const lignes = await prisma.participation.findMany();
    return lignes.map((l) => ({ societeId: l.societeId, detenteurId: l.detenteurId, pourcentage: Number(l.pourcentage) }));
  } catch (e) {
    // shortcut: table absente tant que la migration participations n'est pas appliquée (déploiement du code avant
    // la migration) → sociétés comptées à 100 %, comme avant ; à retirer une fois la migration en production.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2021") return [];
    throw e;
  }
}

// Part réelle de l'utilisateur dans chaque détenteur (Personnel = 1).
export async function chargerParts(): Promise<Map<string, number>> {
  const [owners, participations] = await Promise.all([prisma.owner.findMany({ select: { id: true, type: true } }), chargerParticipations()]);
  const personnel = owners.find((o) => o.type === "PERSONNEL");
  return partsReelles(owners.map((o) => o.id), participations, personnel?.id ?? "");
}

export class ParticipationErreur extends Error {}

// Ajoute ou remplace « detenteurId détient pourcentage % de societeId ».
export async function enregistrerParticipation(societeId: string, detenteurId: string, pourcentageSaisi: unknown) {
  const pourcentage = Number(String(pourcentageSaisi ?? "").replace(",", ".").trim());
  const [societe, detenteur, personnel, existantes] = await Promise.all([
    prisma.owner.findUnique({ where: { id: societeId }, select: { type: true } }),
    prisma.owner.findUnique({ where: { id: detenteurId }, select: { id: true } }),
    prisma.owner.findFirst({ where: { type: "PERSONNEL" }, select: { id: true } }),
    chargerParticipations(),
  ]);
  if (!societe || !detenteur || !personnel) throw new ParticipationErreur("Société ou détenteur introuvable.");
  const erreur = Number.isFinite(pourcentage)
    ? verifierParticipation({ societeId, detenteurId, pourcentage }, existantes, personnel.id)
    : "Pourcentage invalide.";
  if (erreur) throw new ParticipationErreur(erreur);
  const valeur = Math.round(pourcentage * 100) / 100;
  await prisma.participation.upsert({
    where: { societeId_detenteurId: { societeId, detenteurId } },
    create: { societeId, detenteurId, pourcentage: valeur },
    update: { pourcentage: valeur },
  });
}

export async function retirerParticipation(societeId: string, detenteurId: string) {
  await prisma.participation.deleteMany({ where: { societeId, detenteurId } });
}
