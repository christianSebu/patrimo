"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

export type ChangePasswordState = { error?: string; success?: boolean };

export type UpdateNameState = { error?: string; success?: boolean };

export async function updateName(_prevState: UpdateNameState, formData: FormData): Promise<UpdateNameState> {
  const session = await auth();
  if (!session?.user?.email) return { error: "Non authentifié." };

  const name = formData.get("name");
  if (typeof name !== "string" || !name.trim()) {
    return { error: "Le nom ne peut pas être vide." };
  }

  await prisma.authUser.update({ where: { email: session.user.email }, data: { name: name.trim() } });
  // Affiché dans l'en-tête (src/app/(app)/layout.tsx), lu directement depuis
  // la base plutôt que depuis le JWT — la session ne serait sinon rafraîchie
  // qu'à la prochaine connexion.
  revalidatePath("/", "layout");

  return { success: true };
}

export async function changePassword(
  _prevState: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const session = await auth();
  if (!session?.user?.email) return { error: "Non authentifié." };

  const currentPassword = formData.get("currentPassword");
  const newPassword = formData.get("newPassword");
  const confirmPassword = formData.get("confirmPassword");

  if (typeof currentPassword !== "string" || typeof newPassword !== "string" || typeof confirmPassword !== "string") {
    return { error: "Champs invalides." };
  }
  if (newPassword.length < 8) {
    return { error: "Le nouveau mot de passe doit faire au moins 8 caractères." };
  }
  if (newPassword !== confirmPassword) {
    return { error: "La confirmation ne correspond pas au nouveau mot de passe." };
  }

  const user = await prisma.authUser.findUnique({ where: { email: session.user.email } });
  if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return { error: "Mot de passe actuel incorrect." };
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.authUser.update({ where: { id: user.id }, data: { passwordHash } });

  return { success: true };
}
