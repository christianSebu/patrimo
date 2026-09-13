import Link from "next/link";
import { completeConnection } from "@/lib/data/connections";

export default async function ConnecterCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; state?: string; error?: string; error_description?: string }>;
}) {
  const { code, state, error, error_description: errorDescription } = await searchParams;

  if (error) {
    return (
      <div className="max-w-lg space-y-4">
        <h1 className="text-2xl font-semibold">Consentement refusé</h1>
        <p className="text-sm text-destructive">{errorDescription ?? error}</p>
        <Link href="/comptes/connecter" className="text-primary underline">
          Réessayer
        </Link>
      </div>
    );
  }

  // state = "<connectionId>:<ownerId>" (voir startConnection) — Enable
  // Banking nous le renvoie tel quel après le consentement.
  const [connectionId, ownerId] = (state ?? "").split(":");

  if (!code || !connectionId || !ownerId) {
    return (
      <div className="max-w-lg space-y-4">
        <h1 className="text-2xl font-semibold">Connexion incomplète</h1>
        <p className="text-sm text-muted-foreground">Paramètres de callback manquants.</p>
        <Link href="/comptes/connecter" className="text-primary underline">
          Réessayer
        </Link>
      </div>
    );
  }

  const result = await completeConnection(connectionId, ownerId, code).then(
    (accounts) => ({ ok: true as const, accounts }),
    (err: Error) => ({ ok: false as const, error: err.message })
  );

  return (
    <div className="max-w-lg space-y-4">
      {result.ok ? (
        <>
          <h1 className="text-2xl font-semibold">Banque connectée</h1>
          <p className="text-sm text-muted-foreground">
            {result.accounts.length} compte{result.accounts.length > 1 ? "s" : ""} synchronisé
            {result.accounts.length > 1 ? "s" : ""}
            {" — "}
            {result.accounts.filter((a) => a.isNew).length} nouveau{result.accounts.filter((a) => a.isNew).length > 1 ? "x" : ""},{" "}
            {result.accounts.filter((a) => !a.isNew).length} rattaché{result.accounts.filter((a) => !a.isNew).length > 1 ? "s" : ""} à un compte existant.
          </p>
          <Link
            href="/comptes"
            className="inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Voir mes comptes
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">Échec de la connexion</h1>
          <p className="text-sm text-destructive">{result.error}</p>
          <Link href="/comptes/connecter" className="text-primary underline">
            Réessayer
          </Link>
        </>
      )}
    </div>
  );
}
