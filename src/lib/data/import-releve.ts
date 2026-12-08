import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { aInserer, detectInternalTransfers, loadRulesOrdered, matchTransaction, type CleTransaction } from "@/lib/data/transactions";
import { convertir, type OperationLue } from "@/lib/import-csv/operations";
import type { Reglages } from "@/lib/import-csv/reglages";

// Import des relevés CSV sur un compte manuel (#37) : même déduplication et
// mêmes règles de catégorisation que la synchronisation bancaire.

type Regle = Parameters<typeof matchTransaction>[0][number];

export function preparerImport(operations: OperationLue[], existantes: CleTransaction[], regles: Regle[]) {
  const nouvelles = aInserer(operations, existantes).map((o) => ({ ...o, categoryId: matchTransaction(regles, o) }));
  return { nouvelles, dejaPresentes: operations.length - nouvelles.length };
}

export class ImportImpossibleError extends Error {}

async function compteImportable(accountId: string) {
  const compte = await prisma.account.findUnique({ where: { id: accountId }, select: { feedMode: true, accountType: true } });
  if (!compte) throw new ImportImpossibleError("Compte introuvable.");
  if (compte.feedMode !== "MANUAL" || compte.accountType === "CRYPTO") {
    throw new ImportImpossibleError("L'import CSV est réservé aux comptes non connectés à une banque (hors crypto).");
  }
}

async function analyser(accountId: string, texte: string, reglages: Reglages) {
  await compteImportable(accountId);
  const lu = convertir(texte, reglages, new Date());
  const [existantes, regles] = await Promise.all([
    prisma.transaction.findMany({ where: { accountId }, select: { externalId: true, bookingDate: true, amount: true, label: true } }),
    loadRulesOrdered(),
  ]);
  return { lu, ...preparerImport(lu.operations, existantes, regles) };
}

export async function apercuImport(accountId: string, texte: string, reglages: Reglages) {
  const { lu, nouvelles, dejaPresentes } = await analyser(accountId, texte, reglages);
  return {
    lues: lu.operations.length,
    nbNouvelles: nouvelles.length,
    nouvelles: nouvelles.slice(0, 30),
    dejaPresentes,
    illisibles: lu.illisibles,
    solde: lu.solde,
  };
}

export async function importerReleve(accountId: string, texte: string, reglages: Reglages, nomFichier: string) {
  const { lu, nouvelles } = await analyser(accountId, texte, reglages);
  await prisma.$transaction(async (tx) => {
    // Rien de nouveau (réimport) : pas d'import vide dans la liste.
    if (nouvelles.length > 0) {
      const imp = await tx.importReleve.create({ data: { accountId, nomFichier: nomFichier.slice(0, 200), nbOperations: nouvelles.length } });
      await tx.transaction.createMany({
        data: nouvelles.map((o) => ({
          accountId,
          bookingDate: o.bookingDate,
          valueDate: o.bookingDate,
          amount: o.amount,
          label: o.label,
          categoryId: o.categoryId,
          importReleveId: imp.id,
        })),
      });
    }
    await tx.account.update({ where: { id: accountId }, data: { importCsv: reglages as unknown as Prisma.InputJsonValue } });
    if (lu.solde) {
      const { date, valeur } = lu.solde;
      await tx.balanceSnapshot.upsert({
        where: { accountId_valuationDate: { accountId, valuationDate: date } },
        update: { balance: valeur, source: "MANUAL" },
        create: { accountId, valuationDate: date, balance: valeur, source: "MANUAL" },
      });
      // Le solde courant ne recule pas : seul un relevé au moins aussi récent que le dernier le remplace.
      const plusRecent = await tx.balanceSnapshot.findFirst({ where: { accountId }, orderBy: { valuationDate: "desc" } });
      if (plusRecent && plusRecent.valuationDate.getTime() <= date.getTime()) {
        await tx.account.update({ where: { id: accountId }, data: { currentBalance: valeur } });
      }
    }
  });
  await detectInternalTransfers();
  return { importees: nouvelles.length };
}

export async function annulerImport(importId: string) {
  await prisma.importReleve.delete({ where: { id: importId } });
}

export function listerImports(accountId: string) {
  return prisma.importReleve.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 5 });
}
