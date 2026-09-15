import Link from "next/link";
import { listAllAssets } from "@/lib/data/assets";
import { AssetsGrid } from "@/components/assets-grid";

export default async function ActifsPage() {
  const items = await listAllAssets();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Actifs</h1>
        <details className="relative">
          <summary className="list-none rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 [&::-webkit-details-marker]:hidden cursor-pointer">
            + Actif
          </summary>
          <div className="absolute right-0 z-10 mt-2 w-56 overflow-hidden rounded-lg border border-border bg-card shadow-[var(--shadow-card)]">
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
      </div>

      <AssetsGrid items={items} />
    </div>
  );
}
