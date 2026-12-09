import { prisma } from "@/lib/db";
import type { SocieteVue } from "@/lib/vues";

// Sociétés déclarées par l'utilisateur (tout détenteur autre que Personnel).
export function listerSocietesVue(): Promise<SocieteVue[]> {
  return prisma.owner.findMany({ where: { type: { not: "PERSONNEL" } }, select: { id: true, name: true, type: true } });
}
