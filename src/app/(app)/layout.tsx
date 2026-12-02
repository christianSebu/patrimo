import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NavLinks } from "./nav-links";
import { PrivacyProvider } from "@/lib/privacy-context";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

function Deconnexion({ className }: { className: string }) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/connexion" });
      }}
    >
      <button type="submit" className={className}>
        Se déconnecter
      </button>
    </form>
  );
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Lu directement en base (pas depuis le JWT) pour refléter tout de suite
  // un nom modifié dans /parametres, sans attendre une reconnexion.
  const authUser = session?.user?.email
    ? await prisma.authUser.findUnique({ where: { email: session.user.email }, select: { name: true } })
    : null;
  const displayName = authUser?.name || session?.user?.email;

  return (
    <PrivacyProvider>
      <div className="min-h-screen lg:flex">
        {/* Grand écran : barre latérale fixe à gauche, comme l'appli de gestion locative. */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
          <Link href="/tableau-de-bord" className="border-b border-border px-5 pt-6 pb-4">
            <span className="block font-serif text-xl font-semibold tracking-tight">Patrimo</span>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Patrimoine</span>
          </Link>
          <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
            <NavLinks vertical />
          </nav>
          <div className="space-y-2 border-t border-border p-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 px-1">
              <ThemeToggle />
              <PrivacyToggle />
            </div>
            <Link href="/parametres" className="block truncate rounded-lg px-3 py-2 transition-colors hover:bg-muted hover:text-foreground">
              {displayName}
            </Link>
            <Deconnexion className="w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-negatif/10 hover:text-negatif" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Téléphone et tablette : logo et réglages sur la 1re ligne, menu défilant sur la 2e. */}
          <header className="mx-4 mt-4 mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)] sm:mx-6 sm:mt-6 sm:px-6 lg:hidden">
            <Link href="/tableau-de-bord" className="font-serif text-[17px] font-semibold">
              Patrimo
            </Link>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <ThemeToggle />
              <PrivacyToggle />
              <Link href="/parametres" className="max-w-32 truncate hover:text-foreground hover:underline">
                {displayName}
              </Link>
              <Deconnexion className="rounded-lg border border-input px-2.5 py-1 transition-colors hover:bg-muted" />
            </div>
            <nav aria-label="Navigation principale" className="-mx-1 flex w-full gap-1 overflow-x-auto px-1 pb-0.5">
              <NavLinks />
            </nav>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10">{children}</main>
        </div>
      </div>
    </PrivacyProvider>
  );
}
