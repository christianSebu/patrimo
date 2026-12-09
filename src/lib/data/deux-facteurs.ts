import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
import {
  base32Encode,
  empreinteCodeSecours,
  genererCodesSecours,
  genererSecret,
  urlOtpauth,
  verifierTotp,
  base32Decode,
} from "@/lib/totp";

// Double authentification (TOTP), facultative : activation confirmée par un
// premier code, codes de secours à usage unique, désactivation par un code.
export class DeuxFacteursErreur extends Error {}

export const exigeSecondFacteur = (u: { totpActif: boolean; totpSecret: string | null }) => u.totpActif && !!u.totpSecret;

export function indexCodeSecours(code: string, empreintes: string[]): number {
  return empreintes.indexOf(empreinteCodeSecours(code));
}

async function utilisateur(email: string) {
  const u = await prisma.authUser.findUnique({ where: { email } });
  if (!u) throw new DeuxFacteursErreur("Compte introuvable.");
  return u;
}

// Nouveau secret en attente (la 2FA reste inactive jusqu'à confirmation).
export async function demarrerActivation(email: string) {
  const u = await utilisateur(email);
  if (u.totpActif) throw new DeuxFacteursErreur("La double authentification est déjà active.");
  const cle = base32Encode(genererSecret());
  await prisma.authUser.update({ where: { id: u.id }, data: { totpSecret: encrypt(cle), totpDernierPas: null } });
  const url = urlOtpauth(email, cle);
  return { cle, url, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
}

function nouveauxCodes() {
  const codes = genererCodesSecours();
  return { codes, empreintes: codes.map(empreinteCodeSecours) };
}

// Le premier code prouve que l'application génère les bons codes.
export async function confirmerActivation(email: string, code: string): Promise<string[]> {
  const u = await utilisateur(email);
  if (u.totpActif || !u.totpSecret) throw new DeuxFacteursErreur("Aucune activation en cours.");
  const pas = verifierTotp(base32Decode(decrypt(u.totpSecret)), code, Date.now(), null);
  if (pas === null) throw new DeuxFacteursErreur("Code incorrect : vérifiez l'heure du téléphone et réessayez.");
  const { codes, empreintes } = nouveauxCodes();
  await prisma.authUser.update({ where: { id: u.id }, data: { totpActif: true, totpDernierPas: pas, codesSecours: empreintes } });
  return codes;
}

// Code TOTP (anti-rejeu) ou code de secours (retiré après usage).
export async function verifierSecondFacteur(email: string, code: string): Promise<boolean> {
  const u = await prisma.authUser.findUnique({ where: { email } });
  if (!u || !exigeSecondFacteur(u)) return false;
  const pas = verifierTotp(base32Decode(decrypt(u.totpSecret!)), code, Date.now(), u.totpDernierPas);
  if (pas !== null) {
    await prisma.authUser.update({ where: { id: u.id }, data: { totpDernierPas: pas } });
    return true;
  }
  const i = indexCodeSecours(code, u.codesSecours);
  if (i < 0) return false;
  await prisma.authUser.update({ where: { id: u.id }, data: { codesSecours: u.codesSecours.filter((_, j) => j !== i) } });
  return true;
}

export async function desactiver(email: string, code: string) {
  if (!(await verifierSecondFacteur(email, code))) throw new DeuxFacteursErreur("Code incorrect.");
  await prisma.authUser.update({ where: { email }, data: { totpActif: false, totpSecret: null, totpDernierPas: null, codesSecours: [] } });
}

export async function regenererCodes(email: string, code: string): Promise<string[]> {
  if (!(await verifierSecondFacteur(email, code))) throw new DeuxFacteursErreur("Code incorrect.");
  const { codes, empreintes } = nouveauxCodes();
  await prisma.authUser.update({ where: { email }, data: { codesSecours: empreintes } });
  return codes;
}

export async function etatDeuxFacteurs(email: string) {
  const u = await prisma.authUser.findUnique({ where: { email }, select: { totpActif: true, codesSecours: true } });
  return { actif: !!u?.totpActif, codesRestants: u?.codesSecours.length ?? 0 };
}
