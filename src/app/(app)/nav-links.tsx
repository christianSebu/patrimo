"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/tableau-de-bord", label: "Tableau de bord", icon: "⊞" },
  { href: "/actifs", label: "Actifs", icon: "◈", alsoActiveOn: ["/comptes", "/biens", "/autres-actifs"] },
  { href: "/credits", label: "Passif", icon: "▤" },
  { href: "/budget", label: "Budget", icon: "◔" },
  { href: "/recurrents", label: "Récurrents", icon: "↻" },
  { href: "/projection", label: "Projection", icon: "↗" },
  { href: "/valorisation", label: "Valorisation", icon: "◎" },
  { href: "/transactions", label: "Transactions", icon: "⇄" },
];

// Barre latérale (vertical, grand écran) ou bandeau défilant (téléphone).
export function NavLinks({ vertical = false }: { vertical?: boolean }) {
  const pathname = usePathname();

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const isActive =
          pathname.startsWith(item.href) || (item.alsoActiveOn?.some((p) => pathname.startsWith(p)) ?? false);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-medium transition-colors ${
              vertical ? "rounded-lg px-3 py-2" : "rounded-full px-3 py-1.5"
            } ${isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            {vertical && (
              <span aria-hidden className="w-4 text-center text-[15px] leading-none opacity-80">
                {item.icon}
              </span>
            )}
            {item.label}
          </Link>
        );
      })}
    </>
  );
}
