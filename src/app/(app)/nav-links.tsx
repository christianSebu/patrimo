"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Icônes à trait fin (#39), dessinées ici plutôt que tirées d'une bibliothèque.
const ICONES = {
  tableau: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  actifs: (
    <>
      <path d="M12 3.5 3.5 8 12 12.5 20.5 8 12 3.5Z" />
      <path d="m3.5 12.5 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16.5 8.5 4.5 8.5-4.5" />
    </>
  ),
  passif: (
    <>
      <path d="M3.5 9.5 12 4l8.5 5.5" />
      <path d="M5.5 10.5v7M10 10.5v7M14 10.5v7M18.5 10.5v7" />
      <path d="M3.5 20h17" />
    </>
  ),
  budget: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5V12h8.5" />
    </>
  ),
  recurrents: (
    <>
      <path d="M17 3 20.5 6.5 17 10" />
      <path d="M3.5 11.5v-2a3 3 0 0 1 3-3h14" />
      <path d="M7 21 3.5 17.5 7 14" />
      <path d="M20.5 12.5v2a3 3 0 0 1-3 3h-14" />
    </>
  ),
  projection: (
    <>
      <path d="m3.5 17.5 6-6 4 4 7-7" />
      <path d="M15 8.5h5.5V14" />
    </>
  ),
  parametres: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" />
    </>
  ),
  rapport: (
    <>
      <path d="M6.5 3.5h8l4 4v13h-12z" />
      <path d="M14.5 3.5v4h4" />
      <path d="M9.5 12.5h5M9.5 16h5" />
    </>
  ),
  valorisation: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9v11h13V9" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  transactions: (
    <>
      <path d="M4 8h15.5" />
      <path d="M16 4.5 19.5 8 16 11.5" />
      <path d="M20 16H4.5" />
      <path d="M8 12.5 4.5 16 8 19.5" />
    </>
  ),
};

function Icone({ nom }: { nom: keyof typeof ICONES }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 opacity-80"
    >
      {ICONES[nom]}
    </svg>
  );
}

const NAV_ITEMS: { href: string; label: string; icon: keyof typeof ICONES; alsoActiveOn?: string[] }[] = [
  { href: "/tableau-de-bord", label: "Tableau de bord", icon: "tableau" },
  { href: "/actifs", label: "Actifs", icon: "actifs", alsoActiveOn: ["/comptes", "/biens", "/autres-actifs"] },
  { href: "/credits", label: "Passif", icon: "passif" },
  { href: "/budget", label: "Budget", icon: "budget" },
  { href: "/recurrents", label: "Récurrents", icon: "recurrents" },
  { href: "/projection", label: "Projection", icon: "projection" },
  { href: "/rapport", label: "Rapport annuel", icon: "rapport" },
  { href: "/valorisation", label: "Valorisation", icon: "valorisation" },
  { href: "/transactions", label: "Transactions", icon: "transactions" },
  { href: "/parametres", label: "Paramètres", icon: "parametres" },
];

// Liens du menu : barre latérale du grand écran et menu dépliant du téléphone.
export function NavLinks() {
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
            className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icone nom={item.icon} />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}
