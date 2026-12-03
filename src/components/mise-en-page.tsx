import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

// Briques de mise en page des pages de l'application (#40) : en-tête
// éditorial (petite étiquette au-dessus du titre), sélecteur en pilule et
// carte « double bord » qui apparaît avec un léger décalage (classe
// .apparition de globals.css, coupée si l'on demande moins d'animations).

export function EnTete({
  etiquette,
  titre,
  description,
  children,
}: {
  etiquette: string;
  titre: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <span className="mb-2 inline-block rounded-full bg-muted px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {etiquette}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">{titre}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </header>
  );
}

export function Selecteur({
  label,
  options,
}: {
  label: string;
  options: { href: string; label: string; actif: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex gap-1 rounded-full border border-border bg-card p-1 text-sm">
      {options.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          aria-current={o.actif ? "page" : undefined}
          className={`rounded-full px-3 py-1 transition-colors ${
            o.actif ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

export function Carte({
  ordre = 0,
  className,
  children,
  title,
}: {
  ordre?: number;
  className?: string;
  children: ReactNode;
  title?: string;
}) {
  return (
    <section
      title={title}
      className={`apparition rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)] ${className ?? ""}`}
      style={{ "--delai": `${ordre * 60}ms` } as CSSProperties}
    >
      {children}
    </section>
  );
}

export function Titre({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-medium text-muted-foreground">{children}</h2>;
}

export const dateDuJour = () =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(
    new Date()
  );
