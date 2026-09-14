"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";
import { ASSET_BUCKET_LABELS } from "@/lib/account-labels";
import type { AssetBucket } from "@/generated/prisma/client";

// Palette dérivée de l'accent + teintes voisines — cohérente avec la
// palette fintech de l'app plutôt qu'un jeu de couleurs générique.
const COLORS = ["#2563eb", "#059669", "#f59e0b", "#8b5cf6", "#ef4444", "#0ea5e9", "#64748b"];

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
            {positive.map((entry, i) => (
              <Cell key={entry.bucket} fill={COLORS[i % COLORS.length]} />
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
