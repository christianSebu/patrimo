"use client";

import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR, formatPourcent } from "@/lib/format";
import { ASSET_BUCKET_LABELS } from "@/lib/account-labels";
import type { AssetBucket } from "@/generated/prisma/client";

// Couleur fixe par classe d'actifs (jetons --classe-* de globals.css, une
// teinte par mode), pour qu'une classe garde sa couleur d'une vue à l'autre.
// Parts dans cet ordre fixe, pas triées par montant : les teintes ont été
// validées au daltonisme (skill dataviz) pour les parts qui se touchent dans
// cet ordre — triées par montant, « Autre » (rose) pouvait jouxter « Actions »
// (bleu-vert), quasi identiques pour un deutéranope. Obligations et fonds
// euros, absents à ce jour, sont à revalider s'ils apparaissent.
const BUCKET_COLORS: Record<AssetBucket, string> = {
  LIQUIDITES: "var(--classe-liquidites)",
  ACTIONS: "var(--classe-actions)",
  OBLIGATIONS: "var(--classe-obligations)",
  IMMOBILIER: "var(--classe-immobilier)",
  FONDS_EURO: "var(--classe-fonds-euro)",
  CRYPTO: "var(--classe-crypto)",
  AUTRE: "var(--classe-autre)",
};
const ORDRE = Object.keys(BUCKET_COLORS) as AssetBucket[];

export function AssetClassDonut({ data }: { data: { bucket: AssetBucket; value: number }[] }) {
  const { hidden } = usePrivacy();
  const positive = data.filter((d) => d.value > 0);
  // Voir le commentaire équivalent dans net-worth-chart.tsx : Recharts génère
  // des ids internes qui peuvent différer entre serveur et client, donc on
  // ne monte le graphique qu'après l'hydratation.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Sans cadre : posé dans la carte « Répartition des actifs » du tableau de
  // bord (#40), en version compacte (anneau à gauche, légende à droite).
  if (!mounted) {
    return <div className="h-28" />;
  }

  if (hidden) {
    return <div className="flex h-28 items-center justify-center text-sm text-muted-foreground">Répartition masquée</div>;
  }

  if (positive.length === 0) {
    return <div className="flex h-28 items-center justify-center text-sm text-muted-foreground">Aucune donnée</div>;
  }

  const total = positive.reduce((sum, d) => sum + d.value, 0);
  const sorted = [...positive].sort((a, b) => ORDRE.indexOf(a.bucket) - ORDRE.indexOf(b.bucket));

  return (
    <div className="flex items-center gap-4">
      <div className="h-28 w-28 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={sorted}
              dataKey="value"
              nameKey="bucket"
              innerRadius="62%"
              outerRadius="96%"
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
                const pct = formatPourcent((Number(value) / total) * 100, { decimales: 1 });
                return [`${formatEUR(Number(value))} · ${pct}`, ASSET_BUCKET_LABELS[bucket]];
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
      <ul className="min-w-0 flex-1 space-y-1">
        {sorted.map((d) => (
          <li
            key={d.bucket}
            className="flex items-center justify-between gap-3 text-sm"
            title={formatEUR(d.value)}
          >
            <span className="flex min-w-0 items-center gap-2 text-foreground">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: BUCKET_COLORS[d.bucket] }}
                aria-hidden
              />
              <span className="truncate">{ASSET_BUCKET_LABELS[d.bucket]}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {formatPourcent((d.value / total) * 100, { decimales: 1 })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
