import Link from "next/link";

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
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <span className="font-serif text-xl font-semibold tracking-tight">Patrimo</span>
        <Link
          href="/tableau-de-bord"
          className="rounded-full border border-input px-4 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
        >
          Se connecter
        </Link>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 sm:px-10 sm:pt-28 sm:pb-28">
          <p className="mb-6 text-xs font-medium uppercase tracking-[0.2em] text-primary">Patrimoine personnel et professionnel</p>
          <h1 className="max-w-4xl font-serif text-5xl leading-[1.05] font-semibold tracking-tight sm:text-7xl">
            Tout ce que vous possédez, sur une seule page.
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Comptes, placements, immobilier et crédits réunis pour suivre, mois après mois, ce que vaut réellement votre
            patrimoine.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/tableau-de-bord"
              className="rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              Accéder à mon patrimoine
            </Link>
            <a href="#rubriques" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              Ce que Patrimo rassemble ↓
            </a>
          </div>

          <svg
            viewBox="0 0 1200 220"
            className="mt-20 h-auto w-full text-primary"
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
          <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-14 px-6 py-20 sm:grid-cols-2 sm:px-10 sm:py-28">
            {RUBRIQUES.map((r) => (
              <article key={r.numero} className="border-t border-border pt-6">
                <p className="font-mono text-sm text-primary">{r.numero}</p>
                <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight">{r.titre}</h2>
                <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">{r.texte}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-6 py-20 sm:px-10 sm:py-28">
            <h2 className="max-w-3xl font-serif text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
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
        <span className="font-serif font-semibold text-foreground">Patrimo</span>
        <span>Agrégateur patrimonial personnel</span>
        <Link href="/tableau-de-bord" className="hover:text-foreground hover:underline">
          Se connecter
        </Link>
      </footer>
    </div>
  );
}
