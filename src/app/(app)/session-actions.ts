"use server";

import { signOut } from "@/lib/auth";

// Appelée par le verrou d'inactivité de l'écran.
export async function deconnexionInactivite() {
  await signOut({ redirect: false });
}
