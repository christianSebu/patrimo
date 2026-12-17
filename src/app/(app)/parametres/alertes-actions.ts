"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { prisma } from "@/lib/db";
import { envoyerAlertes } from "@/lib/data/alertes";

// Alertes sur le téléphone (issue #36) : abonnement de l'appareil et réglages.

type AbonnementNavigateur = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

export async function abonnerAppareil(abonnement: AbonnementNavigateur) {
  await exigerSession();
  const { endpoint } = abonnement;
  const p256dh = abonnement.keys?.p256dh;
  const auth = abonnement.keys?.auth;
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || typeof p256dh !== "string" || typeof auth !== "string") {
    throw new Error("Abonnement de l'appareil invalide.");
  }
  await prisma.abonnementPush.upsert({ where: { endpoint }, update: { p256dh, auth }, create: { endpoint, p256dh, auth } });
}

export async function desabonnerAppareil(endpoint: string) {
  await exigerSession();
  await prisma.abonnementPush.deleteMany({ where: { endpoint } });
}

// Renvoie le nombre d'envois réussis (0 = aucun appareil n'a reçu la notification).
export async function envoyerAlerteTest(): Promise<number> {
  await exigerSession();
  return envoyerAlertes(
    [{ cle: "test", titre: "Patrimo", corps: "Les alertes arrivent bien sur ce téléphone.", url: "/parametres" }],
    { test: true }
  );
}

export async function enregistrerReglagesAlertes(formData: FormData) {
  await exigerSession();
  const seuilDepense = Number(String(formData.get("seuilDepense") ?? "").replace(",", "."));
  if (!Number.isFinite(seuilDepense) || seuilDepense <= 0) throw new Error("Le seuil doit être un montant positif.");
  const objectifPrecaution = Number(formData.get("objectifPrecaution"));
  if (!Number.isInteger(objectifPrecaution) || objectifPrecaution < 1 || objectifPrecaution > 36) {
    throw new Error("L'objectif d'épargne de précaution doit être un nombre de mois entre 1 et 36.");
  }
  const reglages = {
    plafonds: formData.get("plafonds") === "on",
    depenseInhabituelle: formData.get("depenseInhabituelle") === "on",
    seuilDepense,
    consentements: formData.get("consentements") === "on",
    synchroEchec: formData.get("synchroEchec") === "on",
    virementsRecus: formData.get("virementsRecus") === "on",
    precaution: formData.get("precaution") === "on",
    objectifPrecaution,
  };
  await prisma.reglagesAlertes.upsert({ where: { id: "reglages" }, update: reglages, create: reglages });
  revalidatePath("/parametres");
}
