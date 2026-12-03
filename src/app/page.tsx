import Link from "next/link";
import type { CSSProperties } from "react";

const delai = (ms: number) => ({ "--delai": `${ms}ms` }) as CSSProperties;

// Vitrine publique : seule page accessible sans compte (cf. auth.config.ts).
// Aucune donnée réelle n'y apparaît — la courbe est purement illustrative.

const RUBRIQUES = [
  {
    numero: "01",
    titre: "Comptes et épargne",
    texte: "Comptes courants, livrets et comptes pro synchronisés chaque matin avec vos banques, en lecture seule.",
  },
  {
    numero: "02",
    titre: "Placements",
    texte: "PEA, assurance-vie, PER, crypto : chaque ligne valorisée au dernier cours connu.",
  },
  {
    numero: "03",
    titre: "Immobilier",
    texte: "Résidence, locatif, parts de SCI : une estimation de marché tenue à jour chaque mois.",
  },
  {
    numero: "04",
    titre: "Crédits",
    texte: "Échéanciers complets, capital restant dû, remboursement anticipé ou modulation simulés avant de décider.",
  },
];

const PRINCIPES = [
  { titre: "Une seule vue", texte: "Personnel et professionnel séparés, ou consolidés d'un clic." },
  { titre: "Privé par conception", texte: "Usage strictement personnel, données sensibles chiffrées, hébergement en Europe." },
  { titre: "Lecture seule", texte: "Patrimo regarde vos comptes, il n'y touche jamais." },
];

export default function Vitrine() {
  return (
    <div className="min-h-screen">
      {/* Bandeau sur toute la largeur : nom à gauche, connexion dans le coin droit. */}
      <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md">
        <div className="flex items-center justify-between px-6 py-4 sm:px-10">
          <span className="text-2xl font-semibold tracking-tight sm:text-3xl">Patrimo</span>
          <Link
            href="/tableau-de-bord"
            className="rounded-full border border-input px-5 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Se connecter
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 sm:px-10 sm:pt-28 sm:pb-28">
          <p className="apparition mb-6 inline-block rounded-full bg-muted px-3 py-1 text-[10.5px] font-medium uppercase tracking-[0.2em] text-primary">
            Patrimoine personnel et professionnel
          </p>
          <h1 className="apparition max-w-4xl text-5xl leading-[1.05] font-semibold tracking-tight sm:text-7xl" style={delai(80)}>
            Tout ce que vous possédez, sur une seule page.
          </h1>
          <p className="apparition mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground" style={delai(160)}>
            Comptes, placements, immobilier et crédits réunis pour suivre, mois après mois, ce que vaut réellement votre
            patrimoine.
          </p>
          <div className="apparition mt-10 flex flex-wrap items-center gap-4" style={delai(240)}>
            <Link
              href="/tableau-de-bord"
              className="group inline-flex items-center gap-3 rounded-full bg-primary py-2 pr-2 pl-6 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              Accéder à mon patrimoine
              <span
                aria-hidden
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-px"
              >
                ↗
              </span>
            </Link>
            <a href="#rubriques" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              Ce que Patrimo rassemble ↓
            </a>
          </div>

          <svg
            viewBox="0 0 1200 220"
            className="apparition mt-20 h-auto w-full text-primary"
            style={delai(320)}
            role="img"
            aria-label="Courbe illustrative d'un patrimoine qui progresse"
          >
            <defs>
              <linearGradient id="vitrine-aire" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 190 C 120 182, 200 170, 300 160 S 470 150, 560 128 S 720 112, 820 86 S 1000 58, 1200 24 L 1200 220 L 0 220 Z"
              fill="url(#vitrine-aire)"
            />
            <path
              d="M0 190 C 120 182, 200 170, 300 160 S 470 150, 560 128 S 720 112, 820 86 S 1000 58, 1200 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <circle cx="1200" cy="24" r="6" fill="currentColor" />
          </svg>
        </section>

        <section id="rubriques" className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-6 px-6 py-20 sm:px-10 sm:py-28 lg:grid-cols-12">
            {RUBRIQUES.map((r, i) => (
              <article
                key={r.numero}
                className={`apparition rounded-card border border-border bg-card p-8 shadow-[var(--shadow-card)] sm:p-10 ${
                  i === 0 || i === 3 ? "lg:col-span-7" : "lg:col-span-5"
                }`}
                style={delai(i * 80)}
              >
                <p className="font-mono text-sm text-primary">{r.numero}</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight">{r.titre}</h2>
                <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">{r.texte}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:px-10 sm:py-28">
            <h2 className="max-w-3xl text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
              Pensé pour une seule personne : vous.
            </h2>
            <div className="mt-14 grid gap-10 sm:grid-cols-3">
              {PRINCIPES.map((p) => (
                <div key={p.titre}>
                  <h3 className="text-lg font-semibold">{p.titre}</h3>
                  <p className="mt-2 leading-relaxed opacity-70">{p.texte}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-muted-foreground sm:px-10">
        <span className="font-semibold text-foreground">Patrimo</span>
        <span>Agrégateur patrimonial personnel</span>
        <Link href="/tableau-de-bord" className="hover:text-foreground hover:underline">
          Se connecter
        </Link>
      </footer>
    </div>
  );
}
