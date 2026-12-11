const eurFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatEUR(value: number | string): string {
  return eurFormatter.format(Number(value));
}

export function formatDate(value: Date | string): string {
  return dateFormatter.format(new Date(value));
}

export type Freshness = "vert" | "orange" | "rouge";

// Pastille de fraîcheur, partagée par les listes de comptes, biens et valorisations.
export const FRESHNESS_DOT: Record<Freshness, string> = {
  vert: "bg-positif",
  orange: "bg-alerte",
  rouge: "bg-negatif",
};

// Seuils de fraîcheur de valorisation manuelle — spec §6.2
export function freshnessOf(lastValuedAt: Date | string | null): Freshness {
  if (!lastValuedAt) return "rouge";
  const days = (Date.now() - new Date(lastValuedAt).getTime()) / 86_400_000;
  if (days < 30) return "vert";
  if (days < 60) return "orange";
  return "rouge";
}

// Nombres et pourcentages à la française (virgule décimale, espaces fines),
// partout où un nombre est affiché hors montant en euros.
export function formatNombre(value: number, decimales = 2): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: decimales }).format(value);
}

export function formatPourcent(value: number, { decimales = 2, signe = false }: { decimales?: number; signe?: boolean } = {}): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: decimales,
    signDisplay: signe ? "exceptZero" : "auto",
  }).format(value) + " %";
}
