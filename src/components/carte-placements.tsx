"use client";

import { useEffect, useRef, useState } from "react";
import { disposer, type CasePlacement, type GroupePlacement } from "@/lib/carte-placements";
import { Amount } from "@/components/amount";

const ENTETE = 20; // hauteur du nom de l'enveloppe au-dessus de ses cases
const ECART = 2;

// Variation → couleur : rouge (baisse) ou vert (hausse) mêlé au fond de carte,
// d'autant plus franc que la variation approche `echelle` (en %) ; gris si inconnue.
function couleur(variation: number | null, echelle: number): string {
  if (variation === null) return "var(--color-muted)";
  if (variation === 0) return "color-mix(in oklab, var(--color-muted) 70%, var(--color-card))";
  const intensite = Math.round(30 + 70 * Math.min(Math.abs(variation) / echelle, 1));
  return `color-mix(in oklab, var(--color-${variation < 0 ? "negatif" : "positif"}) ${intensite}%, var(--color-card))`;
}

const pourcent = (v: number | null) =>
  v === null ? "—" : `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

// Capitalisation d'une société (carte d'un indice) : publique, jamais masquée.
const milliards = (v: number) => `${(v / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: v < 1e10 ? 1 : 0 })} Md€`;

export function CartePlacements({
  groupes,
  echelle,
  valeur = "montant",
  libelle = "Carte des placements par enveloppe",
}: {
  groupes: GroupePlacement[];
  echelle: number;
  // « montant » : valeur d'une ligne du patrimoine (masquée en mode confidentialité).
  valeur?: "montant" | "capitalisation";
  libelle?: string;
}) {
  const zone = useRef<HTMLDivElement>(null);
  const [taille, setTaille] = useState({ w: 0, h: 0 });
  const [choisie, setChoisie] = useState<CasePlacement | null>(null);

  useEffect(() => {
    const el = zone.current;
    if (!el) return;
    const observateur = new ResizeObserver(([e]) => setTaille({ w: e.contentRect.width, h: e.contentRect.height }));
    observateur.observe(el);
    return () => observateur.disconnect();
  }, []);

  const totaux = groupes.map((g) => g.children.reduce((s, c) => s + c.size, 0));
  const blocs = taille.w > 0 ? disposer(totaux, { x: 0, y: 0, w: taille.w, h: taille.h }) : [];

  return (
    <div className="space-y-2">
      <div ref={zone} className="relative h-[calc(100dvh-19rem)] min-h-96 overflow-hidden rounded-card" role="img" aria-label={libelle}>
        {blocs.map((bloc, g) => {
          const groupe = groupes[g];
          const avecEntete = bloc.h > ENTETE * 2.5;
          const interieur = {
            x: bloc.x + ECART,
            y: bloc.y + (avecEntete ? ENTETE : ECART),
            w: Math.max(bloc.w - 2 * ECART, 0),
            h: Math.max(bloc.h - (avecEntete ? ENTETE : ECART) - ECART, 0),
          };
          const cases = disposer(groupe.children.map((c) => c.size), interieur);
          return (
            <div key={groupe.name}>
              {avecEntete && (
                <div
                  className="absolute truncate px-1 text-[11px] text-muted-foreground"
                  style={{ left: bloc.x, top: bloc.y + 3, width: bloc.w }}
                >
                  {groupe.name}
                </div>
              )}
              {cases.map((r, i) => {
                const c = groupe.children[i];
                const lisible = r.w > 56 && r.h > 34;
                return (
                  <button
                    key={`${c.name}-${i}`}
                    type="button"
                    onMouseEnter={() => setChoisie(c)}
                    onFocus={() => setChoisie(c)}
                    onClick={() => setChoisie(c)}
                    aria-label={`${c.name}, ${c.enveloppe}, ${pourcent(c.variation)}`}
                    className="absolute overflow-hidden rounded-[3px] p-1.5 text-left text-foreground outline-offset-[-2px] transition-[filter] duration-150 hover:brightness-110"
                    style={{
                      left: r.x + 1,
                      top: r.y + 1,
                      width: Math.max(r.w - 2, 0),
                      height: Math.max(r.h - 2, 0),
                      background: couleur(c.variation, echelle),
                    }}
                  >
                    {lisible && (
                      <>
                        <span className="block truncate text-xs font-semibold">{c.name}</span>
                        <span className="block text-xs tabular-nums">{pourcent(c.variation)}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="min-h-5 text-sm" aria-live="polite">
        {choisie ? (
          <>
            <span className="font-medium">{choisie.name}</span>
            <span className="text-muted-foreground"> · {choisie.enveloppe} · </span>
            {valeur === "montant" ? <Amount value={choisie.size} /> : milliards(choisie.size)}
            <span className={choisie.variation === null ? "text-muted-foreground" : choisie.variation < 0 ? "text-negatif" : "text-positif"}>
              {" "}
              · {pourcent(choisie.variation)}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">Survole ou touche une case pour le détail.</span>
        )}
      </p>
    </div>
  );
}
