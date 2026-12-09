import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NavLinks } from "./nav-links";
import { VerrouInactivite } from "./verrou-inactivite";
import { MenuMobile } from "./menu-mobile";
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

// Contenu du menu : barre latérale du grand écran et menu dépliant du téléphone.
function ContenuMenu({ displayName }: { displayName: string | null | undefined }) {
  return (
    <>
      <Link href="/tableau-de-bord" className="border-b border-border px-5 pt-6 pb-4">
        <span className="block text-xl font-semibold tracking-tight">Patrimo</span>
        <span className="block text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Patrimoine</span>
      </Link>
      <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
        <NavLinks />
      </nav>
      <div className="space-y-2 border-t border-border p-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 px-1">
          <ThemeToggle />
          <PrivacyToggle />
        </div>
        <Link href="/parametres" title="Mon compte et paramètres" className="block truncate rounded-lg px-3 py-2 transition-colors hover:bg-muted hover:text-foreground">
          {displayName}
        </Link>
        <Deconnexion className="w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-negatif/10 hover:text-negatif" />
      </div>
    </>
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
      <VerrouInactivite />
      <div className="min-h-screen lg:flex">
        {/* Grand écran : barre latérale fixe à gauche. */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card lg:flex print:hidden">
          <ContenuMenu displayName={displayName} />
        </aside>

        <div className="min-w-0 flex-1">
          <MenuMobile>
            <ContenuMenu displayName={displayName} />
          </MenuMobile>
          <main className="mx-auto max-w-[96rem] px-4 py-8 sm:px-6 lg:px-10">{children}</main>
        </div>
      </div>
    </PrivacyProvider>
  );
}
