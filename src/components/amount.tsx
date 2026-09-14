"use client";

import { formatEUR } from "@/lib/format";
import { usePrivacy } from "@/lib/privacy-context";

// Longueur fixe indépendante de la valeur réelle, pour ne rien laisser deviner
// (un nombre de points proportionnel au montant fuiterait son ordre de grandeur).
const MASK = "•••••";

export function Amount({ value, className }: { value: number | string; className?: string }) {
  const { hidden } = usePrivacy();
  return (
    <span className={`font-serif tabular-nums ${className ?? ""}`}>
      {hidden ? <span aria-label="Montant masqué">{MASK} €</span> : formatEUR(value)}
    </span>
  );
}
