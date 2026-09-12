import { prisma } from "@/lib/db";
import { defaultAssetClassNameFor } from "@/lib/account-labels";

export async function listManualAccountsForValuation() {
  return prisma.account.findMany({
    where: { feedMode: "MANUAL", isActive: true },
    include: { owner: true, institution: true },
    orderBy: [{ owner: { type: "asc" } }, { label: "asc" }],
  });
}

export type ValuationEntry = { accountId: string; balance: number };

// "Tout valider" (spec §6.2) : crée un BALANCE_SNAPSHOT daté du jour pour
// chaque compte renseigné et met à jour le cache currentBalance/lastValuedAt,
// ainsi que le HOLDING unique du compte (§4.3) utilisé par la répartition
// par classe d'actifs du dashboard (L5).
export async function submitValuations(entries: ValuationEntry[]) {
  if (entries.length === 0) return;
  const valuationDate = new Date();

  await prisma.$transaction(async (tx) => {
    for (const entry of entries) {
      await tx.balanceSnapshot.upsert({
        where: { accountId_valuationDate: { accountId: entry.accountId, valuationDate } },
        update: { balance: entry.balance, source: "MANUAL" },
        create: {
          accountId: entry.accountId,
          valuationDate,
          balance: entry.balance,
          source: "MANUAL",
        },
      });

      const account = await tx.account.update({
        where: { id: entry.accountId },
        data: { currentBalance: entry.balance, lastValuedAt: valuationDate },
      });

      const existingHolding = await tx.holding.findFirst({ where: { accountId: entry.accountId } });
      if (existingHolding) {
        await tx.holding.update({
          where: { id: existingHolding.id },
          data: { totalValue: entry.balance, valuationDate },
        });
      } else {
        const assetClassName = defaultAssetClassNameFor(account.accountType);
        const assetClass = await tx.assetClass.findUniqueOrThrow({ where: { name: assetClassName } });
        await tx.holding.create({
          data: {
            accountId: entry.accountId,
            assetClassId: assetClass.id,
            label: account.label,
            totalValue: entry.balance,
            valuationDate,
          },
        });
      }
    }
  });
}
