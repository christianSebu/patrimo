"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";
import { ASSET_BUCKET_LABELS } from "@/lib/account-labels";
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

  return (
    <div className="h-56 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={positive}
            dataKey="value"
            nameKey="bucket"
            innerRadius="55%"
            outerRadius="80%"
            paddingAngle={2}
            strokeWidth={0}
          >
            {positive.map((entry) => (
              <Cell key={entry.bucket} fill={BUCKET_COLORS[entry.bucket]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, _name, item) => [
              formatEUR(Number(value)),
              ASSET_BUCKET_LABELS[item.payload.bucket as AssetBucket],
            ]}
            contentStyle={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend
            formatter={(value) => ASSET_BUCKET_LABELS[value as AssetBucket]}
            wrapperStyle={{ fontSize: 11, color: "var(--color-muted-foreground)" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
