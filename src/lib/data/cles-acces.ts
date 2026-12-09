import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type { AuthenticationResponseJSON, AuthenticatorTransportFuture, RegistrationResponseJSON } from "@simplewebauthn/server";
import { prisma } from "@/lib/db";
import { siteWebAuthn } from "@/lib/cles-acces";

// Clés d'accès (empreinte, visage) avec SimpleWebAuthn. Le défi est généré
// ici et conservé par l'appelant (cookie), qui le passe aux vérifications.
export class CleAccesErreur extends Error {}

function site() {
  const s = siteWebAuthn();
  if (!s) throw new CleAccesErreur("Clés d'accès indisponibles : adresse de l'application non configurée (AUTH_URL).");
  return s;
}

async function utilisateur(email: string) {
  const u = await prisma.authUser.findUnique({ where: { email }, include: { clesAcces: { select: { id: true, transports: true } } } });
  if (!u) throw new CleAccesErreur("Compte introuvable.");
  return u;
}

export async function optionsEnregistrement(email: string) {
  const { rpID } = site();
  const u = await utilisateur(email);
  return generateRegistrationOptions({
    rpName: "Patrimo",
    rpID,
    userName: email,
    userID: new TextEncoder().encode(u.id),
    attestationType: "none",
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    excludeCredentials: u.clesAcces.map((c) => ({ id: c.id, transports: c.transports })),
  });
}

export async function verifierEnregistrement(email: string, reponse: RegistrationResponseJSON, defi: string, nom: string) {
  const { rpID, origine } = site();
  const u = await utilisateur(email);
  const r = await verifyRegistrationResponse({
    response: reponse,
    expectedChallenge: defi,
    expectedOrigin: origine,
    expectedRPID: rpID,
    requireUserVerification: true,
  }).catch((e: unknown) => {
    throw new CleAccesErreur(`Enregistrement refusé : ${e instanceof Error ? e.message : e}`);
  });
  if (!r.verified) throw new CleAccesErreur("Enregistrement refusé.");
  const { credential } = r.registrationInfo;
  await prisma.cleAcces.create({
    data: {
      id: credential.id,
      userId: u.id,
      clePublique: Buffer.from(credential.publicKey),
      compteur: credential.counter,
      transports: credential.transports ?? [],
      nom: nom.trim().slice(0, 60) || "Appareil",
    },
  });
}

// Clés « découvrables » : l'appareil propose le compte, sans email à saisir.
export async function optionsConnexion() {
  return generateAuthenticationOptions({ rpID: site().rpID, userVerification: "required" });
}

// Utilisateur de la session, ou null si la clé est inconnue, retirée ou la
// signature invalide.
export async function verifierConnexion(reponse: AuthenticationResponseJSON, defi: string) {
  const { rpID, origine } = site();
  const cle = await prisma.cleAcces.findUnique({ where: { id: reponse.id }, include: { user: true } });
  if (!cle) return null;
  const autorise = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();
  if (autorise && cle.user.email.toLowerCase() !== autorise) return null;
  const r = await verifyAuthenticationResponse({
    response: reponse,
    expectedChallenge: defi,
    expectedOrigin: origine,
    expectedRPID: rpID,
    credential: { id: cle.id, publicKey: new Uint8Array(cle.clePublique), counter: cle.compteur, transports: cle.transports as AuthenticatorTransportFuture[] },
    requireUserVerification: true,
  }).catch(() => null);
  if (!r?.verified) return null;
  await prisma.cleAcces.update({ where: { id: cle.id }, data: { compteur: r.authenticationInfo.newCounter, derniereUtilisation: new Date() } });
  return { id: cle.user.id, email: cle.user.email, name: cle.user.name };
}

export function listerCles(email: string) {
  return prisma.cleAcces.findMany({
    where: { user: { email } },
    select: { id: true, nom: true, createdAt: true, derniereUtilisation: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function retirerCle(email: string, id: string) {
  await prisma.cleAcces.deleteMany({ where: { id, user: { email } } });
}
