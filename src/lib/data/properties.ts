import { prisma } from "@/lib/db";
import { requestEstimaValuation } from "@/lib/estima/client";
import type { EstimaPropertyType, EstimaPropertyCondition } from "@/generated/prisma/enums";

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
      loans: {
        orderBy: { startDate: "desc" },
        include: { schedules: { select: { dueDate: true, remainingAfter: true } } },
      },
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
  estimaPropertyType?: EstimaPropertyType;
  surface?: number;
  rooms?: number;
  floor?: number;
  hasElevator?: boolean;
  hasOutdoor?: boolean;
  hasParking?: boolean;
  estimaCondition?: EstimaPropertyCondition;
  dpeClass?: string;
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
        estimaPropertyType: input.estimaPropertyType,
        surface: input.surface,
        rooms: input.rooms,
        floor: input.floor,
        hasElevator: input.hasElevator,
        hasOutdoor: input.hasOutdoor,
        hasParking: input.hasParking,
        estimaCondition: input.estimaCondition,
        dpeClass: input.dpeClass,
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
  estimaPropertyType?: EstimaPropertyType;
  surface?: number;
  rooms?: number;
  floor?: number;
  hasElevator?: boolean;
  hasOutdoor?: boolean;
  hasParking?: boolean;
  estimaCondition?: EstimaPropertyCondition;
  dpeClass?: string;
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
      estimaPropertyType: input.estimaPropertyType ?? null,
      surface: input.surface ?? null,
      rooms: input.rooms ?? null,
      floor: input.floor ?? null,
      hasElevator: input.hasElevator ?? null,
      hasOutdoor: input.hasOutdoor ?? null,
      hasParking: input.hasParking ?? null,
      estimaCondition: input.estimaCondition ?? null,
      dpeClass: input.dpeClass ?? null,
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

export class EstimaValuationUnavailableError extends Error {}

// Valorise un bien via le service externe Estima et enregistre le résultat
// comme une PropertyValuation normale (source "API", même table que les
// saisies manuelles) — Estima ne fait pas de double tenue d'historique côté
// Patrimo, c'est cette upsert qui construit la courbe de valorisation.
export async function estimatePropertyViaEstima(propertyId: string) {
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) throw new Error("Bien introuvable.");

  if (!property.address || !property.estimaPropertyType || !property.surface || !property.rooms) {
    throw new EstimaValuationUnavailableError(
      "Adresse, type de bien, surface et nombre de pièces sont requis pour estimer via Estima."
    );
  }

  const result = await requestEstimaValuation({
    externalRef: property.id,
    address: property.address,
    propertyType: property.estimaPropertyType,
    surface: property.surface,
    rooms: property.rooms,
    floor: property.floor,
    hasElevator: property.hasElevator,
    hasOutdoor: property.hasOutdoor,
    hasParking: property.hasParking,
    condition: property.estimaCondition,
    dpeClass: property.dpeClass,
  });

  const valuationDate = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.propertyValuation.upsert({
      where: { propertyId_valuationDate: { propertyId, valuationDate } },
      update: {
        value: result.estimatedValue,
        source: "API",
        confidenceScore: result.confidenceScore,
        comparablesUsed: result.comparablesUsed,
      },
      create: {
        propertyId,
        valuationDate,
        value: result.estimatedValue,
        source: "API",
        confidenceScore: result.confidenceScore,
        comparablesUsed: result.comparablesUsed,
      },
    });
    await tx.property.update({
      where: { id: propertyId },
      data: { currentValue: result.estimatedValue, lastValuedAt: valuationDate },
    });
  });

  return result;
}

export type MonthlyEstimaResult =
  | { propertyId: string; label: string; status: "ok"; estimatedValue: number }
  | { propertyId: string; label: string; status: "error"; detail: string };

// Revalorisation mensuelle automatique des biens actifs éligibles (spec
// Estima §8 : 1x/mois pour Patrimo, déclenché côté Patrimo en V1). Chaque
// bien est isolé dans son propre try/catch — un échec (Estima en panne,
// secteur sans données DVF) ne bloque pas les autres.
export async function runMonthlyEstimaValuations(): Promise<MonthlyEstimaResult[]> {
  const properties = await prisma.property.findMany({
    where: {
      isActive: true,
      address: { not: null },
      estimaPropertyType: { not: null },
      surface: { not: null },
      rooms: { not: null },
    },
  });

  const results: MonthlyEstimaResult[] = [];
  for (const property of properties) {
    try {
      const result = await estimatePropertyViaEstima(property.id);
      results.push({
        propertyId: property.id,
        label: property.label,
        status: "ok",
        estimatedValue: result.estimatedValue,
      });
    } catch (error) {
      results.push({
        propertyId: property.id,
        label: property.label,
        status: "error",
        detail: error instanceof Error ? error.message : "Erreur inconnue.",
      });
    }
  }

  return results;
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
