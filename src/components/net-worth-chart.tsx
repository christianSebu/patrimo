"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";

export type NetWorthHistoryPoint = { month: string; netWorth: number };

export function NetWorthChart({ data }: { data: NetWorthHistoryPoint[] }) {
  const { hidden } = usePrivacy();

  if (hidden) {
    return (
      <div className="flex h-56 items-center justify-center rounded-card border border-border bg-card text-sm text-muted-foreground shadow-[var(--shadow-card)]">
        Courbe masquée
      </div>
    );
  }

  return (
    <div className="h-56 rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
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
