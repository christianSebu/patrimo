import { signInWithPassword } from "./actions";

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
        <form action={signInWithPassword} className="space-y-3">
          <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
          <label htmlFor="email" className="sr-only">
            Email
          </label>
          <input
            id="email"
            type="email"
            name="email"
            required
            autoFocus
            autoComplete="email"
            placeholder="ton@email.com"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <label htmlFor="password" className="sr-only">
            Mot de passe
          </label>
          <input
            id="password"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Mot de passe"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {error && <p className="text-sm text-negatif">Email ou mot de passe incorrect.</p>}
          <button
            type="submit"
            className="w-full rounded-full bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Se connecter
          </button>
        </form>
      </div>
    </main>
  );
}
