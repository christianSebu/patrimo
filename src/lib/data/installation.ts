import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export class InstallationErreur extends Error {}

// Page « Créer mon compte » ouverte seulement si INSTALL_TOKEN est défini et
// qu'aucun compte n'existe encore : un inconnu ne peut pas s'approprier une
// instance déjà installée.
export async function installationOuverte(): Promise<boolean> {
  return !!process.env.INSTALL_TOKEN && (await prisma.authUser.count()) === 0;
}

// Vérification et création dans une même transaction sérialisable : deux
// envois simultanés ne peuvent pas créer deux comptes.
export async function creerPremierCompte(email: string, motDePasse: string) {
  const passwordHash = await hashPassword(motDePasse);
  await prisma.$transaction(
    async (tx) => {
      if ((await tx.authUser.count()) > 0) throw new InstallationErreur("Un compte existe déjà : connectez-vous.");
      await tx.authUser.create({ data: { email, passwordHash } });
    },
    { isolationLevel: "Serializable" }
  );
}
