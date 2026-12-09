import { cookies } from "next/headers";

// Défi WebAuthn de la clé d'accès en cours : cookie protégé, 5 minutes,
// effacé après usage. Lu côté serveur, jamais fourni par le navigateur.
export const COOKIE_DEFI = "patrimo-webauthn-defi";

export async function poserDefi(defi: string) {
  (await cookies()).set(COOKIE_DEFI, defi, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 300,
    path: "/",
  });
}

export async function lireDefi(): Promise<string | null> {
  return (await cookies()).get(COOKIE_DEFI)?.value ?? null;
}

export async function effacerDefi() {
  (await cookies()).delete(COOKIE_DEFI);
}

// Lecture depuis l'en-tête Cookie d'une requête (vérification d'Auth.js).
export function lireCookie(entete: string | null, nom: string): string | null {
  for (const morceau of (entete ?? "").split(";")) {
    const [cle, ...valeur] = morceau.trim().split("=");
    if (cle === nom) return decodeURIComponent(valeur.join("="));
  }
  return null;
}
