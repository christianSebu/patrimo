"use client";

import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";

export type PointScenarios = { annee: string; prudent: number; median: number; optimiste: number };

// Trois scénarios de projection (issue #32) ; même précautions que NetWorthChart
// (montage après hydratation, masquage des montants).
export function ProjectionChart({ data }: { data: PointScenarios[] }) {
  const { hidden } = usePrivacy();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="h-80 rounded-card border border-border bg-card shadow-[var(--shadow-card)]" />;
  if (hidden) {
    return (
      <div className="flex h-80 items-center justify-center rounded-card border border-border bg-card text-sm text-muted-foreground shadow-[var(--shadow-card)]">
        Courbe masquée
      </div>
    );
  }

  return (
    <div className="apparition h-80 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="annee" tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--color-muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={56}
            tickFormatter={(v) => `${Math.round(v / 1000)}k`}
          />
          <Tooltip
            formatter={(value) => formatEUR(Number(value))}
            contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8, fontSize: 13 }}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Line type="monotone" dataKey="optimiste" name="Optimiste" stroke="var(--color-positif)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
          <Line type="monotone" dataKey="median" name="Médian" stroke="var(--color-primary)" strokeWidth={2.5} dot={false} />
          <Line type="monotone" dataKey="prudent" name="Prudent" stroke="var(--color-alerte)" strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
