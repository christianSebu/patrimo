import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { NavLinks } from "./nav-links";
import { PrivacyProvider } from "@/lib/privacy-context";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <PrivacyProvider>
      <div className="min-h-screen">
        <header className="mx-4 mt-4 mb-2 flex items-center justify-between rounded-card border border-border bg-card px-6 py-3 shadow-[var(--shadow-card)] sm:mx-6 sm:mt-6">
          <nav className="flex items-center gap-5">
            <span className="mr-1 font-serif text-[17px] font-semibold">Patrimo</span>
            <NavLinks />
          </nav>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <ThemeToggle />
            <PrivacyToggle />
            <Link href="/parametres" className="hover:text-foreground hover:underline">
              {session?.user?.email}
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
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </div>
    </PrivacyProvider>
  );
}
