import { auth, signOut } from "@/lib/auth";
import { NavLinks } from "./nav-links";
import { PrivacyProvider } from "@/lib/privacy-context";
import { PrivacyToggle } from "@/components/privacy-toggle";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <PrivacyProvider>
      <div className="min-h-screen">
        <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3 shadow-sm">
          <nav className="flex items-center gap-5">
            <span className="mr-1 flex items-center gap-2 font-semibold">
              <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden />
              Patrimo
            </span>
            <NavLinks />
          </nav>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <PrivacyToggle />
            <span>{session?.user?.email}</span>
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
        <main className="mx-auto max-w-4xl px-6 py-8">{children}</main>
      </div>
    </PrivacyProvider>
  );
}
