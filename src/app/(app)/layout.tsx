import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NavLinks } from "./nav-links";
import { PrivacyProvider } from "@/lib/privacy-context";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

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
      <div className="min-h-screen">
        {/* Sur téléphone : logo et réglages sur la 1re ligne, menu défilant sur la 2e. */}
        <header className="mx-4 mt-4 mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)] sm:mx-6 sm:mt-6 sm:px-6">
          <Link href="/tableau-de-bord" className="font-serif text-[17px] font-semibold">
            Patrimo
          </Link>
          <nav aria-label="Navigation principale" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 pb-0.5 lg:order-none lg:w-auto lg:flex-1">
            <NavLinks />
          </nav>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <ThemeToggle />
            <PrivacyToggle />
            <Link href="/parametres" className="max-w-32 truncate hover:text-foreground hover:underline">
              {displayName}
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/connexion" });
              }}
            >
              <button
                type="submit"
                className="rounded-lg border border-input px-2.5 py-1 transition-colors hover:bg-muted"
              >
                Se déconnecter
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      </div>
    </PrivacyProvider>
  );
}
