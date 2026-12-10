"use client";

import { useEffect, useState } from "react";
import { Sankey, Tooltip, ResponsiveContainer } from "recharts";
import { usePrivacy } from "@/lib/privacy-context";
import { formatEUR } from "@/lib/format";
import type { FluxBudget, NoeudFlux, RoleFlux } from "@/lib/flux-budget";

// Couleur par rôle (jetons --flux-* de globals.css, validés au daltonisme) :
// le nom de chaque nœud est écrit à côté, la couleur n'est qu'un repère.
const COULEURS: Record<RoleFlux, string> = {
  revenu: "var(--flux-revenu)",
  total: "var(--flux-revenu)",
  deficit: "var(--negatif)",
  depense: "var(--flux-depense)",
  epargne: "var(--flux-epargne)",
  reste: "var(--muted-foreground)",
};

type NoeudRendu = { x: number; y: number; width: number; height: number; payload: NoeudFlux & { value: number } };
type LienRendu = {
  sourceX: number;
  targetX: number;
  sourceY: number;
  targetY: number;
  sourceControlX: number;
  targetControlX: number;
  linkWidth: number;
  payload: { target: NoeudFlux };
};

// Nom complet dans l'infobulle ; coupé ici pour ne pas déborder sur la colonne voisine.
const court = (nom: string) => (nom.length > 22 ? `${nom.slice(0, 21)}…` : nom);

function Noeud({ x, y, width, height, payload }: NoeudRendu) {
  // Étiquette à gauche pour les grandes catégories (entre les colonnes), à droite sinon.
  const aDroite = payload.colonne !== 2;
  const tx = aDroite ? x + width + 6 : x - 6;
  const ty = y + height / 2;
  return (
    <g>
      <rect x={x} y={y} width={width} height={Math.max(height, 2)} rx={2} fill={COULEURS[payload.role]} />
      <text
        x={tx}
        y={ty}
        textAnchor={aDroite ? "start" : "end"}
        className="fill-foreground"
        style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 3, strokeLinejoin: "round" }}
      >
        {height >= 26 ? (
          <>
            <tspan x={tx} dy="-0.2em" fontSize={12} fontWeight={500}>
              {court(payload.name)}
            </tspan>
            <tspan x={tx} dy="1.25em" fontSize={11} className="fill-muted-foreground tabular-nums">
              {formatEUR(payload.value)}
            </tspan>
          </>
        ) : (
          // Nœud trop fin pour deux lignes : nom et montant sur une seule.
          <tspan dy="0.35em" fontSize={12}>
            <tspan fontWeight={500}>{court(payload.name)}</tspan>
            <tspan dx={6} fontSize={11} className="fill-muted-foreground tabular-nums">
              {formatEUR(payload.value)}
            </tspan>
          </tspan>
        )}
      </text>
    </g>
  );
}

function Lien({ sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload }: LienRendu) {
  const [survol, setSurvol] = useState(false);
  return (
    <path
      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={COULEURS[payload.target.role]}
      strokeOpacity={survol ? 0.5 : 0.25}
      strokeWidth={Math.max(linkWidth, 1)}
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
    />
  );
}

type ElementInfobulle = { payload?: { name?: string; value?: number; source?: NoeudFlux; target?: NoeudFlux } };

function Infobulle({ active, payload }: { active?: boolean; payload?: ElementInfobulle[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  const titre = p.source && p.target ? `${p.source.name} → ${p.target.name}` : p.name;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[var(--shadow-card)]">
      <div className="font-medium text-foreground">{titre}</div>
      <div className="tabular-nums text-muted-foreground">{formatEUR(p.value ?? 0)}</div>
    </div>
  );
}

// Flux du budget de la période : revenus → total → dépenses, épargne, reste → détail.
export function BudgetFlux({ flux }: { flux: FluxBudget }) {
  const { hidden } = usePrivacy();
  // Recharts génère des identifiants différents côté serveur et client : montage après hydratation.
  const [monte, setMonte] = useState(false);
  useEffect(() => setMonte(true), []);

  // Hauteur selon la colonne la plus chargée.
  const parColonne = [0, 1, 2, 3].map((c) => flux.nodes.filter((n) => n.colonne === c).length);
  const hauteur = Math.max(280, Math.max(...parColonne) * 40);

  if (!monte) return <div style={{ height: hauteur }} />;
  if (hidden) {
    return <div className="flex h-28 items-center justify-center text-sm text-muted-foreground">Flux masqués</div>;
  }

  const resume = flux.nodes
    .filter((n) => n.colonne === 2)
    .map((n) => n.name)
    .join(", ");
  return (
    // Sur téléphone, le diagramme garde une largeur lisible et défile horizontalement.
    <div className="overflow-x-auto" role="img" aria-label={`Flux du budget : revenus répartis entre ${resume}`}>
      <div className={parColonne[3] ? "min-w-[880px]" : "min-w-[640px]"} style={{ height: hauteur }}>
        <ResponsiveContainer width="100%" height="100%">
          <Sankey
            data={flux}
            sort={false}
            // Une grande catégorie sans détail reste dans sa colonne au lieu d'être poussée à droite.
            align="left"
            nodeWidth={10}
            nodePadding={18}
            // Place à droite pour les étiquettes du détail, s'il y en a un.
            margin={{ top: 8, right: parColonne[3] ? 230 : 8, bottom: 8, left: 8 }}
            node={(props: unknown) => <Noeud {...(props as NoeudRendu)} />}
            link={(props: unknown) => <Lien {...(props as LienRendu)} />}
          >
            <Tooltip content={<Infobulle />} />
          </Sankey>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
