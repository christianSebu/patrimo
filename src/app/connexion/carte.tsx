// Cadre commun des pages de connexion.
export function CarteConnexion({ sousTitre, children }: { sousTitre: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="apparition w-full max-w-sm space-y-6 rounded-card border border-border bg-card p-8 shadow-[var(--shadow-card)]">
        <div className="space-y-1 text-center">
          <div className="mx-auto mb-2 h-2 w-2 rounded-full bg-accent" aria-hidden />
          <h1 className="text-2xl font-semibold">Patrimo</h1>
          <p className="text-sm text-muted-foreground">{sousTitre}</p>
        </div>
        {children}
      </div>
    </main>
  );
}
