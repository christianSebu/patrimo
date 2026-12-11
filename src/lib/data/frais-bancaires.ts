import { prisma } from "@/lib/db";
import { resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";
import { resumeFraisBancaires } from "@/lib/frais-bancaires";

// Frais bancaires d'une année et de la précédente (#61), et frais de gestion
// des contrats estimés (pourcentage annuel × valeur actuelle), pour mémoire.
export async function getFraisBancaires(filter: OwnerFilter, annee: number) {
  const ownerIds = await resolveOwnerIds(filter);
  const proprietaire = ownerIds ? { ownerId: { in: ownerIds } } : {};
  const [ops, contrats] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        account: proprietaire,
        isInternalTransfer: false,
        miseDeCote: false,
        bookingDate: { gte: new Date(Date.UTC(annee - 1, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) },
        category: { OR: [{ name: "Frais bancaires" }, { parent: { name: "Frais bancaires" } }] },
      },
      select: { amount: true, bookingDate: true, category: { select: { name: true } }, account: { select: { institution: { select: { name: true } } } } },
    }),
    prisma.account.findMany({
      where: { ...proprietaire, isActive: true, fraisGestion: { not: null } },
      select: { label: true, currentBalance: true, fraisGestion: true },
    }),
  ]);
  return {
    resume: resumeFraisBancaires(
      ops.map((o) => ({ date: o.bookingDate, montant: Number(o.amount), type: o.category!.name, etablissement: o.account.institution.name })),
      annee
    ),
    gestion: contrats
      .map((c) => ({ nom: c.label, taux: Number(c.fraisGestion), valeur: Math.round(Number(c.currentBalance) * Number(c.fraisGestion)) / 100 }))
      .filter((c) => c.valeur > 0)
      .sort((a, b) => b.valeur - a.valeur),
  };
}
