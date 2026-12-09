"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/lib/exiger-session";
import { creerSociete, modifierSociete, supprimerSociete, SocieteErreur } from "@/lib/data/societes";
import { enregistrerParticipation, retirerParticipation, ParticipationErreur } from "@/lib/data/participations";

export type EtatSociete = { erreur?: string; ok?: boolean };

// Erreur prévue → message à l'écran ; la liste et les sélecteurs de vue se
// mettent à jour partout.
async function executer(f: () => Promise<void>): Promise<EtatSociete> {
  await exigerSession();
  try {
    await f();
  } catch (e) {
    if (e instanceof SocieteErreur) return { erreur: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const champs = (formData: FormData) => ({ nom: formData.get("nom"), forme: formData.get("forme") });

export async function creerSocieteAction(_etat: EtatSociete, formData: FormData) {
  return executer(() => creerSociete(champs(formData)));
}

export async function modifierSocieteAction(id: string, _etat: EtatSociete, formData: FormData) {
  return executer(() => modifierSociete(id, champs(formData)));
}

export async function supprimerSocieteAction(id: string) {
  return executer(() => supprimerSociete(id));
}

export async function enregistrerParticipationAction(societeId: string, _etat: EtatSociete, formData: FormData) {
  return executerParticipation(() => enregistrerParticipation(societeId, String(formData.get("detenteurId") ?? ""), formData.get("pourcentage")));
}

export async function retirerParticipationAction(societeId: string, detenteurId: string) {
  return executerParticipation(() => retirerParticipation(societeId, detenteurId));
}

async function executerParticipation(f: () => Promise<void>): Promise<EtatSociete> {
  await exigerSession();
  try {
    await f();
  } catch (e) {
    if (e instanceof ParticipationErreur) return { erreur: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
