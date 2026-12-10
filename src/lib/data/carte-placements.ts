import { prisma } from "@/lib/db";
import type { LignePlacement } from "@/lib/carte-placements";

// Lignes cotées des comptes actifs : positions (ISIN ou crypto) et wallets.
// Les espèces et les soldes sans détail ne sont pas des placements cotés.
export async function lignesPlacements(): Promise<LignePlacement[]> {
  const holdings = await prisma.holding.findMany({
    where: { account: { isActive: true }, OR: [{ isin: { not: null } }, { account: { cryptoAddress: { not: null } } }] },
    select: {
      label: true,
      isin: true,
      totalValue: true,
      variationJour: true,
      unitValue: true,
      averageCost: true,
      account: { select: { label: true } },
    },
  });
  return holdings.map((h) => ({
    enveloppe: h.account.label,
    label: h.label,
    isin: h.isin,
    valeur: Number(h.totalValue),
    variationJour: h.variationJour === null ? null : Number(h.variationJour),
    cours: h.unitValue === null ? null : Number(h.unitValue),
    pru: h.averageCost === null ? null : Number(h.averageCost),
  }));
}
