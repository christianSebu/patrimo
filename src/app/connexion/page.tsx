import { FormulaireConnexion } from "./formulaire";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="apparition w-full max-w-sm space-y-6 rounded-card border border-border bg-card p-8 shadow-[var(--shadow-card)]">
        <div className="space-y-1 text-center">
          <div className="mx-auto mb-2 h-2 w-2 rounded-full bg-accent" aria-hidden />
          <h1 className="text-2xl font-semibold">Patrimo</h1>
          <p className="text-sm text-muted-foreground">Connexion</p>
        </div>
        <FormulaireConnexion callbackUrl={callbackUrl ?? ""} erreurInitiale={!!error} />
      </div>
    </main>
  );
}
