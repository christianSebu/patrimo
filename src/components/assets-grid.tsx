"use client";

import { FRESHNESS_DOT } from "@/lib/format";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Amount } from "@/components/amount";
import { ASSET_CATEGORIES, ASSET_CATEGORY_LABELS, type AssetCategory } from "@/lib/account-labels";
import type { AssetItem } from "@/lib/data/assets";

const CATEGORY_ICON: Record<AssetCategory, ReactNode> = {
  COMPTES_BANCAIRES: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  ),
  IMMOBILIER: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9h13v-9" />
      <path d="M10 19v-5h4v5" />
    </svg>
  ),
  CRYPTOMONNAIES: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9.3c0-1 1.1-1.5 3-1.5s3 .8 3 1.8-1.1 1.2-3 1.4-3 .8-3 1.9 1.2 1.8 3 1.8 3-.5 3-1.4" />
      <line x1="12" y1="6.5" x2="12" y2="17.5" />
    </svg>
  ),
  INVESTISSEMENTS: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <polyline points="3 17 9 11 13 15 21 7" />
      <polyline points="14 7 21 7 21 14" />
    </svg>
  ),
  AUTRES: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 12h8M12 8v8" />
    </svg>
  ),
};

// Logo de la banque, ou l'icône de la catégorie s'il n'y en a pas ou s'il ne se charge pas.
function LogoOuIcone({ logoUrl, icone }: { logoUrl: string | null; icone: ReactNode }) {
  const [echec, setEchec] = useState(false);
  if (!logoUrl || echec) return icone;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo distant (Enable Banking), taille fixe
    <img src={logoUrl} alt="" width={40} height={40} loading="lazy" onError={() => setEchec(true)} className="h-full w-full bg-white object-contain p-1" />
  );
}

export function AssetsGrid({ items }: { items: AssetItem[] }) {
  const [category, setCategory] = useState<AssetCategory | "TOUS">("TOUS");
  const [ownerId, setOwnerId] = useState<string | "TOUS">("TOUS");
  const [search, setSearch] = useState("");

  const owners = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) map.set(item.ownerId, item.ownerName);
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "TOUS" && item.category !== category) return false;
      if (ownerId !== "TOUS" && item.ownerId !== ownerId) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.subtitle.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, category, ownerId, search]);

  const total = filtered.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="space-y-6">
      <div className="apparition rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="text-xs text-muted-foreground">{filtered.length} actif{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}</div>
        <div className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
          <Amount value={total} />
        </div>
      </div>

      {owners.length > 1 && (
        <div className="flex flex-wrap gap-1 rounded-full border border-border bg-card p-1 text-sm">
          <button
            type="button"
            onClick={() => setOwnerId("TOUS")}
            className={`rounded-full px-3 py-1 transition-colors ${
              ownerId === "TOUS"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Tous les détenteurs
          </button>
          {owners.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setOwnerId(o.id)}
              className={`rounded-full px-3 py-1 transition-colors ${
                ownerId === o.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {o.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-full border border-border bg-card p-1 text-sm">
          <button
            type="button"
            onClick={() => setCategory("TOUS")}
            className={`rounded-full px-3 py-1 transition-colors ${
              category === "TOUS"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            Tous
          </button>
          {ASSET_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1 transition-colors ${
                category === c
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {ASSET_CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un actif…"
          className="w-full rounded-full border border-input bg-transparent px-4 py-1.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-56"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun actif ne correspond à ce filtre.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((item, i) => (
            <Link
              key={item.id}
              href={item.href}
              className="apparition rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-colors hover:border-primary/40"
              style={{ "--delai": `${Math.min(i, 8) * 50}ms` } as CSSProperties}
            >
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-primary">
                  <LogoOuIcone logoUrl={item.logoUrl} icone={CATEGORY_ICON[item.category]} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${FRESHNESS_DOT[item.freshness]}`}
                      title="Fraîcheur de la valorisation"
                    />
                    <div className="truncate text-sm font-medium">{item.label}</div>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{item.subtitle}</div>
                </div>
              </div>
              <div className="text-xl font-semibold tabular-nums">
                <Amount value={item.value} />
              </div>
              {item.changePct !== null && (
                <div className={`text-xs ${item.changePct >= 0 ? "text-positif" : "text-negatif"}`}>
                  {item.changePct >= 0 ? "+" : ""}
                  {item.changePct.toFixed(2)} %{" "}
                  {item.category === "CRYPTOMONNAIES" || item.category === "INVESTISSEMENTS"
                    ? "depuis le début du suivi"
                    : "depuis l'achat"}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
