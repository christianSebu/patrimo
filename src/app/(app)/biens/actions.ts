"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createProperty,
  updateProperty,
  setPropertyActive,
  deletePropertyIfEmpty,
} from "@/lib/data/properties";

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
  });

  revalidatePath("/biens");
  redirect(`/biens/${property.id}`);
}

export async function updatePropertyAction(propertyId: string, formData: FormData) {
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
  });

  revalidatePath("/biens");
  revalidatePath(`/biens/${propertyId}`);
}

export async function setPropertyActiveAction(propertyId: string, isActive: boolean) {
  await setPropertyActive(propertyId, isActive);
  revalidatePath("/biens");
  revalidatePath(`/biens/${propertyId}`);
}

export async function deletePropertyAction(propertyId: string) {
  await deletePropertyIfEmpty(propertyId);
  revalidatePath("/biens");
  redirect("/biens");
}
