"use server";

import { exigerSession } from "@/lib/exiger-session";
import { redirect } from "next/navigation";
import { startConnection } from "@/lib/data/connections";
import { getBaseUrl } from "@/lib/base-url";

export async function startConnectionAction(formData: FormData) {
  await exigerSession();
  const institutionId = String(formData.get("institutionId"));
  const ownerId = String(formData.get("ownerId"));
  if (!institutionId || !ownerId) {
    throw new Error("Sélectionne une banque et un détenteur.");
  }

  const baseUrl = await getBaseUrl();
  const { redirectLink } = await startConnection(institutionId, ownerId, baseUrl);
  redirect(redirectLink);
}
