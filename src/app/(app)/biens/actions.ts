"use server";

import { exigerSession } from "@/lib/exiger-session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createProperty,
  updateProperty,
  setPropertyActive,
  deletePropertyIfEmpty,
  estimatePropertyViaEstima,
  submitPropertyValuations,
} from "@/lib/data/properties";
import type { EstimaPropertyType, EstimaPropertyCondition } from "@/generated/prisma/enums";

function optionalInt(formData: FormData, key: string): number | undefined {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : undefined;
}

function optionalBoolean(formData: FormData, key: string): boolean | undefined {
  const raw = formData.get(key);
  if (raw === null) return undefined;
  return raw === "true";
}

function optionalEnum<T extends string>(formData: FormData, key: string, values: readonly T[]): T | undefined {
  const raw = formData.get(key);
  return typeof raw === "string" && (values as readonly string[]).includes(raw) ? (raw as T) : undefined;
}

const ESTIMA_PROPERTY_TYPES = ["APPARTEMENT", "MAISON"] as const;
const ESTIMA_CONDITIONS = ["NEUF", "BON_ETAT", "A_RENOVER"] as const;

function estimaFieldsFromForm(formData: FormData) {
  return {
    estimaPropertyType: optionalEnum<EstimaPropertyType>(formData, "estimaPropertyType", ESTIMA_PROPERTY_TYPES),
    surface: optionalNumber(formData, "surface"),
    rooms: optionalInt(formData, "rooms"),
    floor: optionalInt(formData, "floor"),
    hasElevator: optionalBoolean(formData, "hasElevator"),
    hasOutdoor: optionalBoolean(formData, "hasOutdoor"),
    hasParking: optionalBoolean(formData, "hasParking"),
    estimaCondition: optionalEnum<EstimaPropertyCondition>(formData, "estimaCondition", ESTIMA_CONDITIONS),
    dpeClass: (formData.get("dpeClass") as string | null)?.trim() || undefined,
  };
}

function optionalNumber(formData: FormData, key: string): number | undefined {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function optionalDate(formData: FormData, key: string): Date | undefined {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function createPropertyAction(formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || undefined;

  if (!ownerId || !label) {
    throw new Error("Le détenteur et le libellé sont obligatoires.");
  }

  const property = await createProperty({
    ownerId,
    label,
    address,
    acquisitionDate: optionalDate(formData, "acquisitionDate"),
    acquisitionValue: optionalNumber(formData, "acquisitionValue"),
    initialValue: optionalNumber(formData, "initialValue"),
    ...estimaFieldsFromForm(formData),
  });

  revalidatePath("/biens");
  redirect(`/biens/${property.id}`);
}

export async function updatePropertyAction(propertyId: string, formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim() || undefined;

  if (!ownerId || !label) {
    throw new Error("Le détenteur et le libellé sont obligatoires.");
  }

  await updateProperty(propertyId, {
    ownerId,
    label,
    address,
    acquisitionDate: optionalDate(formData, "acquisitionDate"),
    acquisitionValue: optionalNumber(formData, "acquisitionValue"),
    ...estimaFieldsFromForm(formData),
  });

  revalidatePath("/biens");
  revalidatePath(`/biens/${propertyId}`);
}

export async function estimatePropertyAction(propertyId: string) {
  await exigerSession();
  await estimatePropertyViaEstima(propertyId);
  revalidatePath("/biens");
  revalidatePath(`/biens/${propertyId}`);
}

export async function setPropertyActiveAction(propertyId: string, isActive: boolean) {
  await exigerSession();
  await setPropertyActive(propertyId, isActive);
  revalidatePath("/biens");
  revalidatePath(`/biens/${propertyId}`);
}

export async function deletePropertyAction(propertyId: string) {
  await exigerSession();
  await deletePropertyIfEmpty(propertyId);
  revalidatePath("/biens");
  redirect("/biens");
}

// Valeur saisie à la main (ex-page Valorisation), datée du jour.
export async function valoriserBienAction(propertyId: string, formData: FormData) {
  await exigerSession();
  const brut = String(formData.get("value") ?? "").replace(/\s/g, "").replace(",", ".");
  const value = Number(brut);
  if (brut === "" || !Number.isFinite(value) || value < 0) throw new Error("Merci de saisir une valeur.");
  await submitPropertyValuations([{ propertyId, value }]);
  revalidatePath("/actifs");
  revalidatePath(`/biens/${propertyId}`);
}
