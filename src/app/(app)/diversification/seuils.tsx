"use client";

import { useActionState } from "react";
import { enregistrerSeuilsAction, type EtatSeuils } from "./actions";
import type { Seuils } from "@/lib/diversification";

const CHAMPS: { nom: keyof Omit<Seuils, "garantie">; libelle: string }[] = [
  { nom: "ligne", libelle: "Une seule ligne de placement" },
  { nom: "bien", libelle: "Un seul bien immobilier" },
  { nom: "etablissement", libelle: "Un seul établissement" },
  { nom: "immobilier", libelle: "Immobilier (biens et SCPI)" },
  { nom: "nonLiquide", libelle: "Actifs non liquides" },
];

export function FormulaireSeuils({ seuils }: { seuils: Seuils }) {
  const [etat, envoyer, enCours] = useActionState<EtatSeuils, FormData>(enregistrerSeuilsAction, {});
  return (
    <form action={envoyer} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {CHAMPS.map((c) => (
          <label key={c.nom} className="space-y-1 text-xs text-muted-foreground">
            {c.libelle}
            <span className="flex items-center gap-1">
              <input
                name={c.nom}
                type="number"
                min={1}
                max={100}
                required
                defaultValue={seuils[c.nom]}
                className="w-20 rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              %
            </span>
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={enCours}
        className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        Enregistrer les seuils
      </button>
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
      {etat.ok && <p className="text-sm text-positif">Seuils enregistrés.</p>}
    </form>
  );
}
