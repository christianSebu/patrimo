"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { startConnection } from "@/lib/data/connections";

async function getBaseUrl() {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function startConnectionAction(formData: FormData) {
  const institutionId = String(formData.get("institutionId"));
  const ownerId = String(formData.get("ownerId"));
  if (!institutionId || !ownerId) {
    throw new Error("Sélectionne une banque et un détenteur.");
  }

  const baseUrl = await getBaseUrl();
  const { redirectLink } = await startConnection(institutionId, ownerId, baseUrl);
  redirect(redirectLink);
}
