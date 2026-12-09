"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { confirmerActivation, demarrerActivation, desactiver, DeuxFacteursErreur, regenererCodes } from "@/lib/data/deux-facteurs";

export type EtatDeuxFacteurs = {
  erreur?: string;
  activation?: { cle: string; qr: string };
  codesSecours?: string[];
  termine?: boolean;
};

// Toujours le compte de la session : jamais un email venu du formulaire.
async function avecCompte(f: (email: string) => Promise<EtatDeuxFacteurs>): Promise<EtatDeuxFacteurs> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return { erreur: "Non authentifié." };
  try {
    const etat = await f(email);
    revalidatePath("/parametres");
    return etat;
  } catch (e) {
    if (e instanceof DeuxFacteursErreur) return { erreur: e.message };
    throw e;
  }
}

const code = (formData: FormData) => String(formData.get("code") ?? "");

export async function demarrerActivationAction(): Promise<EtatDeuxFacteurs> {
  return avecCompte(async (email) => {
    const { cle, qr } = await demarrerActivation(email);
    return { activation: { cle, qr } };
  });
}

export async function confirmerActivationAction(_e: EtatDeuxFacteurs, formData: FormData): Promise<EtatDeuxFacteurs> {
  return avecCompte(async (email) => ({ codesSecours: await confirmerActivation(email, code(formData)) }));
}

export async function regenererCodesAction(_e: EtatDeuxFacteurs, formData: FormData): Promise<EtatDeuxFacteurs> {
  return avecCompte(async (email) => ({ codesSecours: await regenererCodes(email, code(formData)) }));
}

export async function desactiverAction(_e: EtatDeuxFacteurs, formData: FormData): Promise<EtatDeuxFacteurs> {
  return avecCompte(async (email) => {
    await desactiver(email, code(formData));
    return { termine: true };
  });
}
