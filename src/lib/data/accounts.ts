import { prisma } from "@/lib/db";
import type { AccountType, FiscalEnvelope } from "@/generated/prisma/client";
import { defaultAssetClassNameFor } from "@/lib/account-labels";

export async function listOwners() {
  return prisma.owner.findMany({ orderBy: { type: "asc" } });
}

export async function listAccountsByOwner() {
  const owners = await prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      accounts: {
        include: { institution: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  return owners;
}

export async function getAccountDetail(id: string) {
  return prisma.account.findUnique({
    where: { id },
    include: {
      owner: true,
      institution: true,
      balanceSnapshots: { orderBy: { valuationDate: "desc" }, take: 24 },
    },
  });
}

async function findOrCreateInstitution(name: string) {
  const trimmed = name.trim();
  const existing = await prisma.institution.findFirst({ where: { name: trimmed } });
  if (existing) return existing;
  return prisma.institution.create({ data: { name: trimmed } });
}

async function getDefaultAssetClassId(accountType: AccountType) {
  const name = defaultAssetClassNameFor(accountType);
  const assetClass = await prisma.assetClass.findUnique({ where: { name } });
  if (!assetClass) throw new Error(`Classe d'actifs "${name}" introuvable — vérifier le seed.`);
  return assetClass.id;
}

export type CreateManualAccountInput = {
  ownerId: string;
  institutionName: string;
  label: string;
  accountType: AccountType;
  fiscalEnvelope: FiscalEnvelope;
  initialBalance?: number;
  initialValuationDate?: Date;
};

export async function createManualAccount(input: CreateManualAccountInput) {
  const institution = await findOrCreateInstitution(input.institutionName);
  // Résolu avant la transaction (comme l'institution) : évite de faire
  // patienter une transaction interactive sur une requête supplémentaire,
  // ce qui peut dépasser son timeout sur des connexions limitées.
  const assetClassId =
    input.initialBalance !== undefined ? await getDefaultAssetClassId(input.accountType) : undefined;

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.create({
      data: {
        ownerId: input.ownerId,
        institutionId: institution.id,
        label: input.label,
        accountType: input.accountType,
        feedMode: "MANUAL",
        fiscalEnvelope: input.fiscalEnvelope,
        currentBalance: input.initialBalance ?? 0,
        lastValuedAt: input.initialBalance !== undefined ? (input.initialValuationDate ?? new Date()) : null,
      },
    });

    if (input.initialBalance !== undefined) {
      const valuationDate = input.initialValuationDate ?? new Date();
      await tx.balanceSnapshot.create({
        data: {
          accountId: account.id,
          valuationDate,
          balance: input.initialBalance,
          source: "MANUAL",
        },
      });

      // Un HOLDING unique par compte manuel dès la création (§4.3) — la
      // classe d'actifs par défaut est une hypothèse de répartition, pas une
      // composition réelle observée (réservé à l'import de relevés, V2 §9).
      await tx.holding.create({
        data: {
          accountId: account.id,
          assetClassId: assetClassId!,
          label: input.label,
          totalValue: input.initialBalance,
          valuationDate,
        },
      });
    }

    return account;
  });
}

export type UpdateManualAccountInput = {
  label: string;
  ownerId: string;
  fiscalEnvelope: FiscalEnvelope;
};

export async function updateAccount(id: string, input: UpdateManualAccountInput) {
  return prisma.account.update({
    where: { id },
    data: {
      label: input.label,
      ownerId: input.ownerId,
      fiscalEnvelope: input.fiscalEnvelope,
    },
  });
}

export async function setAccountActive(id: string, isActive: boolean) {
  return prisma.account.update({ where: { id }, data: { isActive } });
}

// Suppression définitive uniquement autorisée si le compte n'a aucun
// historique — sinon on perdrait des points de la courbe de patrimoine net.
// Dans les autres cas, on archive (isActive = false) plutôt que supprimer.
export async function deleteAccountIfEmpty(id: string) {
  const snapshotCount = await prisma.balanceSnapshot.count({ where: { accountId: id } });
  if (snapshotCount > 0) {
    throw new Error("Impossible de supprimer un compte avec un historique de valorisation — archive-le à la place.");
  }
  await prisma.account.delete({ where: { id } });
}
