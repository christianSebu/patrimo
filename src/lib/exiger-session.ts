import { auth } from "@/lib/auth";

// Chaque server action est un endpoint HTTP public : la vérifier ici en plus
// du middleware, qui reste la seule autre barrière (issue #22, cf. la faille
// de contournement du middleware CVE-2025-29927).
export async function exigerSession(): Promise<void> {
  const session = await auth();
  if (!session?.user) throw new Error("Non authentifié.");
}
