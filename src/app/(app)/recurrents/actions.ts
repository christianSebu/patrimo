"use server";

import { exigerSession } from "@/lib/exiger-session";
import { revalidatePath } from "next/cache";
import { ignorerRecurrent } from "@/lib/data/recurrents";

export async function ignorerRecurrentAction(cle: string, ignorer: boolean) {
  await exigerSession();
  if (!cle || cle.length > 300) throw new Error("Commerçant invalide.");
  await ignorerRecurrent(cle, ignorer);
  revalidatePath("/recurrents");
}
