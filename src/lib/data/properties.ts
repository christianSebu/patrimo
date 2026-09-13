import { prisma } from "@/lib/db";

export async function listPropertiesByOwner() {
  return prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      properties: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        include: { loans: { select: { id: true, label: true } } },
      },
    },
  });
}

export async function getPropertyDetail(id: string) {
  return prisma.property.findUnique({
    where: { id },
    include: {
      owner: true,
      valuations: { orderBy: { valuationDate: "desc" }, take: 24 },
      loans: { orderBy: { startDate: "desc" } },
    },
  });
}

// Liste plate pour un sélecteur de formulaire (ex. lier un crédit à un bien).
export async function listProperties() {
  return prisma.property.findMany({
    where: { isActive: true },
    include: { owner: true },
    orderBy: [{ owner: { type: "asc" } }, { label: "asc" }],
  });
}

export async function listPropertiesForValuation() {
  return prisma.property.findMany({
    where: { isActive: true },
    include: { owner: true },
    orderBy: [{ owner: { type: "asc" } }, { label: "asc" }],
  });
}

export type CreatePropertyInput = {
  ownerId: string;
  label: string;
  address?: string;
  acquisitionDate?: Date;
  acquisitionValue?: number;
  initialValue?: number;
  initialValuationDate?: Date;
};

export async function createProperty(input: CreatePropertyInput) {
  return prisma.$transaction(async (tx) => {
    const property = await tx.property.create({
      data: {
        ownerId: input.ownerId,
        label: input.label,
        address: input.address,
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
      await tx.propertyValuation.create({
        data: {
          propertyId: property.id,
          valuationDate: input.initialValuationDate ?? input.acquisitionDate ?? new Date(),
          value,
          source: "MANUAL",
        },
      });
    }

    return property;
  });
}

export type UpdatePropertyInput = {
  ownerId: string;
  label: string;
  address?: string;
  acquisitionDate?: Date;
  acquisitionValue?: number;
};

export async function updateProperty(id: string, input: UpdatePropertyInput) {
  return prisma.property.update({
    where: { id },
    data: {
      ownerId: input.ownerId,
      label: input.label,
      address: input.address,
      acquisitionDate: input.acquisitionDate,
      acquisitionValue: input.acquisitionValue,
    },
  });
}

export async function setPropertyActive(id: string, isActive: boolean) {
  return prisma.property.update({ where: { id }, data: { isActive } });
}

// Cohérent avec le garde-fou des comptes : on ne perd pas d'historique de
// valorisation, et on ne supprime pas un bien encore relié à un crédit.
export async function deletePropertyIfEmpty(id: string) {
  const [valuationCount, loanCount] = await Promise.all([
    prisma.propertyValuation.count({ where: { propertyId: id } }),
    prisma.loan.count({ where: { propertyId: id } }),
  ]);
  if (valuationCount > 0) {
    throw new Error("Impossible de supprimer un bien avec un historique de valorisation — archive-le à la place.");
  }
  if (loanCount > 0) {
    throw new Error("Impossible de supprimer un bien relié à un crédit — délie le crédit d'abord.");
  }
  await prisma.property.delete({ where: { id } });
}

export type PropertyValuationEntry = { propertyId: string; value: number };

export async function submitPropertyValuations(entries: PropertyValuationEntry[]) {
  if (entries.length === 0) return;
  const valuationDate = new Date();

  await prisma.$transaction(async (tx) => {
    for (const entry of entries) {
      await tx.propertyValuation.upsert({
        where: { propertyId_valuationDate: { propertyId: entry.propertyId, valuationDate } },
        update: { value: entry.value, source: "MANUAL" },
        create: {
          propertyId: entry.propertyId,
          valuationDate,
          value: entry.value,
          source: "MANUAL",
        },
      });
      await tx.property.update({
        where: { id: entry.propertyId },
        data: { currentValue: entry.value, lastValuedAt: valuationDate },
      });
    }
  });
}
