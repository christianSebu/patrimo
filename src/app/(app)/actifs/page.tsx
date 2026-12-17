import Link from "next/link";
import { listAllAssets } from "@/lib/data/assets";
import { AssetsGrid } from "@/components/assets-grid";
import { EnTete } from "@/components/mise-en-page";

export default async function ActifsPage() {
  const items = await listAllAssets();

  return (
    <div className="space-y-6">
      <EnTete etiquette="Patrimoine brut" titre="Actifs" description="Comptes, placements, biens, crypto et autres actifs, tous détenteurs confondus.">
        <details className="relative">
          <summary className="list-none rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 [&::-webkit-details-marker]:hidden cursor-pointer">
            + Actif
          </summary>
          {/* Sous md, le bouton passe sous le titre, à gauche : le menu s'ouvre vers la droite pour rester à l'écran. */}
          <div className="absolute left-0 md:left-auto md:right-0 z-10 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
            <Link href="/comptes/nouveau" className="block px-3 py-2 text-sm transition-colors hover:bg-muted">
              Compte manuel
            </Link>
            <Link href="/comptes/connecter" className="block px-3 py-2 text-sm transition-colors hover:bg-muted">
              Connecter une banque
            </Link>
            <Link href="/comptes/crypto/nouveau" className="block px-3 py-2 text-sm transition-colors hover:bg-muted">
              Wallet crypto
            </Link>
            <Link href="/biens/nouveau" className="block px-3 py-2 text-sm transition-colors hover:bg-muted">
              Bien immobilier
            </Link>
            <Link href="/autres-actifs/nouveau" className="block px-3 py-2 text-sm transition-colors hover:bg-muted">
              Autre actif
            </Link>
          </div>
        </details>
      </EnTete>

      <AssetsGrid items={items} />
    </div>
  );
}
