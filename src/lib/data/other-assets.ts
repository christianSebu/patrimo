import { prisma } from "@/lib/db";

export async function listOtherAssetsByOwner() {
  return prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      otherAssets: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export async function getOtherAssetDetail(id: string) {
  return prisma.otherAsset.findUnique({
    where: { id },
    include: {
      owner: true,
      valuations: { orderBy: { valuationDate: "desc" }, take: 24 },
      loans: {
        orderBy: { startDate: "desc" },
        include: { schedules: { select: { dueDate: true, remainingAfter: true } } },
      },
    },
  });
}

// Liste plate pour un sélecteur de formulaire (ex. lier un crédit à un actif).
export async function listOtherAssets() {
  return prisma.otherAsset.findMany({
    where: { isActive: true },
    orderBy: [{ owner: { type: "asc" } }, { label: "asc" }],
  });
}

export type CreateOtherAssetInput = {
  ownerId: string;
  label: string;
  description?: string;
  acquisitionDate?: Date;
  acquisitionValue?: number;
  initialValue?: number;
  initialValuationDate?: Date;
};

export async function createOtherAsset(input: CreateOtherAssetInput) {
  return prisma.$transaction(async (tx) => {
    const asset = await tx.otherAsset.create({
      data: {
        ownerId: input.ownerId,
        label: input.label,
        description: input.description,
        acquisitionDate: input.acquisitionDate,
        acquisitionValue: input.acquisitionValue,
        currentValue: input.initialValue ?? input.acquisitionValue ?? 0,
        lastValuedAt:
          input.initialValue !== undefined || input.acquisitionValue !== undefined
            ? (input.initialValuationDate ?? input.acquisitionDate ?? new Date())
            : null,
      },
    });

    const value = input.initialValue ?? input.acquisitionValue;
    if (value !== undefined) {
      await tx.otherAssetValuation.create({
        data: {
          otherAssetId: asset.id,
          valuationDate: input.initialValuationDate ?? input.acquisitionDate ?? new Date(),
          value,
          source: "MANUAL",
        },
      });
    }

    return asset;
  });
}

export type UpdateOtherAssetInput = {
  ownerId: string;
  label: string;
  description?: string;
  acquisitionDate?: Date;
  acquisitionValue?: number;
};

export async function updateOtherAsset(id: string, input: UpdateOtherAssetInput) {
  return prisma.otherAsset.update({
    where: { id },
    data: {
      ownerId: input.ownerId,
      label: input.label,
      description: input.description,
      acquisitionDate: input.acquisitionDate,
      acquisitionValue: input.acquisitionValue,
    },
  });
}

export async function setOtherAssetActive(id: string, isActive: boolean) {
  return prisma.otherAsset.update({ where: { id }, data: { isActive } });
}

export type OtherAssetValuationEntry = { value: number; valuationDate?: Date };

export async function submitOtherAssetValuation(id: string, entry: OtherAssetValuationEntry) {
  const valuationDate = entry.valuationDate ?? new Date();
  await prisma.$transaction(async (tx) => {
    await tx.otherAssetValuation.upsert({
      where: { otherAssetId_valuationDate: { otherAssetId: id, valuationDate } },
      update: { value: entry.value, source: "MANUAL" },
      create: { otherAssetId: id, valuationDate, value: entry.value, source: "MANUAL" },
    });
    await tx.otherAsset.update({
      where: { id },
      data: { currentValue: entry.value, lastValuedAt: valuationDate },
    });
  });
}

// Cohérent avec le garde-fou des comptes/biens : on ne perd pas d'historique
// de valorisation.
export async function deleteOtherAssetIfEmpty(id: string) {
  const valuationCount = await prisma.otherAssetValuation.count({ where: { otherAssetId: id } });
  if (valuationCount > 0) {
    throw new Error("Impossible de supprimer un actif avec un historique de valorisation — archive-le à la place.");
  }
  await prisma.otherAsset.delete({ where: { id } });
}
