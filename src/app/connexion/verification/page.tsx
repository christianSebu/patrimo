export default function VerificationPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-sm space-y-2 rounded-card border border-border bg-card p-8 text-center shadow-[var(--shadow-card)]">
        <h1 className="text-xl font-semibold">Vérifie ta boîte mail</h1>
        <p className="text-sm text-muted-foreground">
          Un lien de connexion vient de t&apos;être envoyé. Il expire après un court délai — clique dessus pour accéder
          à Patrimo.
        </p>
      </div>
    </main>
  );
}
