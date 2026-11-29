"use server";

import { exigerSession } from "@/lib/exiger-session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createOtherAsset,
  updateOtherAsset,
  setOtherAssetActive,
  deleteOtherAssetIfEmpty,
  submitOtherAssetValuation,
} from "@/lib/data/other-assets";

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

export async function createOtherAssetAction(formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || undefined;

  if (!ownerId || !label) {
    throw new Error("Le détenteur et le libellé sont obligatoires.");
  }

  const asset = await createOtherAsset({
    ownerId,
    label,
    description,
    acquisitionDate: optionalDate(formData, "acquisitionDate"),
    acquisitionValue: optionalNumber(formData, "acquisitionValue"),
    initialValue: optionalNumber(formData, "initialValue"),
  });

  revalidatePath("/actifs");
  redirect(`/autres-actifs/${asset.id}`);
}

export async function updateOtherAssetAction(assetId: string, formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || undefined;

  if (!ownerId || !label) {
    throw new Error("Le détenteur et le libellé sont obligatoires.");
  }

  await updateOtherAsset(assetId, {
    ownerId,
    label,
    description,
    acquisitionDate: optionalDate(formData, "acquisitionDate"),
    acquisitionValue: optionalNumber(formData, "acquisitionValue"),
  });

  revalidatePath("/actifs");
  revalidatePath(`/autres-actifs/${assetId}`);
}

export async function submitOtherAssetValuationAction(assetId: string, formData: FormData) {
  await exigerSession();
  const value = optionalNumber(formData, "value");
  if (value === undefined) {
    throw new Error("Merci de saisir une valeur.");
  }
  await submitOtherAssetValuation(assetId, { value });
  revalidatePath("/actifs");
  revalidatePath(`/autres-actifs/${assetId}`);
}

export async function setOtherAssetActiveAction(assetId: string, isActive: boolean) {
  await exigerSession();
  await setOtherAssetActive(assetId, isActive);
  revalidatePath("/actifs");
  revalidatePath(`/autres-actifs/${assetId}`);
}

export async function deleteOtherAssetAction(assetId: string) {
  await exigerSession();
  await deleteOtherAssetIfEmpty(assetId);
  revalidatePath("/actifs");
  redirect("/actifs");
}
