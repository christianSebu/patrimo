"use client";

import { useEffect, useState } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";

export type NetWorthHistoryPoint = { month: string; netWorth: number };

// Sans cadre : posée dans la carte « Patrimoine net » du tableau de bord (#40),
// qui lui donne sa hauteur.
export function NetWorthChart({ data }: { data: NetWorthHistoryPoint[] }) {
  const { hidden } = usePrivacy();
  // Recharts génère des ids internes (clip-path) qui peuvent différer entre
  // le rendu serveur et le premier rendu client, ce qui casse l'hydratation
  // React. On ne monte le graphique qu'après l'hydratation — le rendu
  // serveur et le premier rendu client affichent tous les deux ce même
  // squelette, donc rien à réconcilier.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-full" />;
  }

  if (hidden) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Courbe masquée</div>
    );
  }

  return (
    <div className="h-full" role="img" aria-label="Évolution du patrimoine net, mois par mois">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={56}
            tickFormatter={(v) => `${Math.round(v / 1000)}k`}
          />
          <Tooltip
            formatter={(value) => formatEUR(Number(value))}
            contentStyle={{
              background: "var(--color-card)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="netWorth"
            stroke="var(--color-primary)"
            strokeWidth={2}
            fill="url(#netWorthFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
