import { prisma } from "@/lib/db";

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
// en une seule transaction.
export async function submitValuations(entries: ValuationEntry[]) {
  if (entries.length === 0) return;
  const valuationDate = new Date();

  await prisma.$transaction(
    entries.flatMap((entry) => [
      prisma.balanceSnapshot.upsert({
        where: { accountId_valuationDate: { accountId: entry.accountId, valuationDate } },
        update: { balance: entry.balance, source: "MANUAL" },
        create: {
          accountId: entry.accountId,
          valuationDate,
          balance: entry.balance,
          source: "MANUAL",
        },
      }),
      prisma.account.update({
        where: { id: entry.accountId },
        data: { currentBalance: entry.balance, lastValuedAt: valuationDate },
      }),
    ])
  );
}
