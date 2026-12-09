import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { partsReelles, type Participation } from "@/lib/participations";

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
