"use server";

import { signIn } from "@/lib/auth";

export async function sendMagicLink(formData: FormData) {
  const email = formData.get("email");
  const callbackUrl = formData.get("callbackUrl");

  await signIn("resend", {
    email,
    redirectTo: typeof callbackUrl === "string" && callbackUrl ? callbackUrl : "/",
  });
}
