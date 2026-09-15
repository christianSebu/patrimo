"use client";

import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";
import { ASSET_BUCKET_LABELS } from "@/lib/account-labels";
import { Amount } from "@/components/amount";
import type { AssetBucket } from "@/generated/prisma/client";

// Palette catégorielle validée CVD (voir skill dataviz) — couleur fixe par
// catégorie plutôt que par position dans le tableau filtré, pour qu'une
// classe d'actifs garde toujours la même couleur d'une vue à l'autre.
const BUCKET_COLORS: Record<AssetBucket, string> = {
  LIQUIDITES: "#2a78d6",
  ACTIONS: "#eb6834",
  OBLIGATIONS: "#1baf7a",
  IMMOBILIER: "#eda100",
  FONDS_EURO: "#e87ba4",
  CRYPTO: "#008300",
  AUTRE: "#4a3aa7",
};

export function AssetClassDonut({ data }: { data: { bucket: AssetBucket; value: number }[] }) {
  const { hidden } = usePrivacy();
  const positive = data.filter((d) => d.value > 0);
  // Voir le commentaire équivalent dans net-worth-chart.tsx : Recharts génère
  // des ids internes qui peuvent différer entre serveur et client, donc on
  // ne monte le graphique qu'après l'hydratation.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-56 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]" />;
  }

  if (hidden) {
    return (
      <div className="flex h-56 items-center justify-center rounded-card border border-border bg-card text-sm text-muted-foreground shadow-[var(--shadow-card)]">
        Répartition masquée
      </div>
    );
  }

  if (positive.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-card border border-border bg-card text-sm text-muted-foreground shadow-[var(--shadow-card)]">
        Aucune donnée
      </div>
    );
  }

  const total = positive.reduce((sum, d) => sum + d.value, 0);
  const sorted = [...positive].sort((a, b) => b.value - a.value);

  return (
    <div className="rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">Répartition des actifs</h2>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={sorted}
              dataKey="value"
              nameKey="bucket"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={2}
              strokeWidth={0}
            >
              {sorted.map((entry) => (
                <Cell key={entry.bucket} fill={BUCKET_COLORS[entry.bucket]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, _name, item) => {
                const bucket = item.payload.bucket as AssetBucket;
                const pct = ((Number(value) / total) * 100).toFixed(1);
                return [`${formatEUR(Number(value))} · ${pct} %`, ASSET_BUCKET_LABELS[bucket]];
              }}
              contentStyle={{
                background: "var(--color-card)",
                border: "1px solid var(--color-border)",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 space-y-2">
        {sorted.map((d) => (
          <li key={d.bucket} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-foreground">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: BUCKET_COLORS[d.bucket] }}
                aria-hidden
              />
              {ASSET_BUCKET_LABELS[d.bucket]}
            </span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <Amount value={d.value} className="font-semibold" />
              <span className="w-14 text-right text-xs text-muted-foreground">
                {((d.value / total) * 100).toFixed(1)} %
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
