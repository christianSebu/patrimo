"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Téléphone et tablette : barre du haut avec ☰, le menu (même contenu que la
// barre latérale du grand écran) s'ouvre par-dessus la page. Il se referme au
// choix d'une page, au toucher à côté, par ✕ ou Échap.
export function MenuMobile({ children }: { children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const boutonFermer = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    boutonFermer.current?.focus();
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOuvert(false);
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [ouvert]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-border bg-card px-4 py-3 sm:px-6 lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setOuvert(true)}
          aria-label="Ouvrir le menu"
          aria-expanded={ouvert}
          aria-controls="menu-principal"
          className="-m-2 p-2 text-xl leading-none"
        >
          ☰
        </button>
        <Link href="/tableau-de-bord" className="text-lg font-semibold">
          Patrimo
        </Link>
      </header>

      {ouvert && <div className="fixed inset-0 z-40 bg-black/45 lg:hidden" onClick={() => setOuvert(false)} aria-hidden />}

      <aside
        id="menu-principal"
        inert={!ouvert}
        // Un lien du menu (rendu côté serveur) referme le menu en naviguant.
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOuvert(false);
        }}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-background transition-transform duration-200 lg:hidden print:hidden ${
          ouvert ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <button
          ref={boutonFermer}
          type="button"
          onClick={() => setOuvert(false)}
          aria-label="Fermer le menu"
          className="absolute top-5 right-4 p-2 text-lg leading-none text-muted-foreground hover:text-foreground"
        >
          ✕
        </button>
        {children}
      </aside>
    </>
  );
}
