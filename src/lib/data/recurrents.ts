import { prisma } from "@/lib/db";
import { resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";
import { cleCommercant } from "@/lib/data/transactions";
import { detecterRecurrents, type Recurrent } from "@/lib/recurrents";

// Abonnements et dépenses récurrentes d'une vue (issue #31), sur 13 mois de
// dépenses de tous les comptes actifs de ses détenteurs. Virements internes
// et transferts (relevé de carte…) exclus : ce ne sont pas des dépenses.
export async function listRecurrents(filter: OwnerFilter): Promise<{ actifs: Recurrent[]; ignores: Recurrent[] }> {
  const ownerIds = await resolveOwnerIds(filter);
  const [transactions, ignores] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        account: { isActive: true, ...(ownerIds ? { ownerId: { in: ownerIds } } : {}) },
        amount: { lt: 0 },
        isInternalTransfer: false,
        miseDeCote: false,
        bookingDate: { gte: new Date(Date.now() - 400 * 86_400_000) },
        NOT: { category: { type: "TRANSFERT" } },
      },
      select: { label: true, amount: true, bookingDate: true, category: { select: { name: true } } },
    }),
    prisma.recurrentIgnore.findMany({ select: { cle: true } }),
  ]);

  const tous = detecterRecurrents(
    transactions.map((t) => ({
      cle: cleCommercant(t.label),
      libelle: t.label,
      montant: Number(t.amount),
      date: t.bookingDate,
      categorie: t.category?.name ?? null,
    }))
  );
  const cachees = new Set(ignores.map((i) => i.cle));
  return { actifs: tous.filter((r) => !cachees.has(r.cle)), ignores: tous.filter((r) => cachees.has(r.cle)) };
}

// « Ce n'est pas un abonnement » : masqué de la liste, rétablissable.
export async function ignorerRecurrent(cle: string, ignorer: boolean) {
  if (ignorer) await prisma.recurrentIgnore.upsert({ where: { cle }, create: { cle }, update: {} });
  else await prisma.recurrentIgnore.deleteMany({ where: { cle } });
}
