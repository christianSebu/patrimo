"use client";

import { useActionState } from "react";
import { mettreAJourCompositionsAction } from "./actions";

export function BoutonMiseAJour() {
  const [etat, envoyer, enCours] = useActionState(mettreAJourCompositionsAction, {});
  return (
    <form action={envoyer} className="flex items-center gap-2">
      <button
        type="submit"
        disabled={enCours}
        className="rounded-full border border-input px-3 py-1 text-xs transition-colors hover:bg-muted disabled:opacity-50"
      >
        {enCours ? "Mise à jour…" : "Mettre à jour"}
      </button>
      {etat.ok && !enCours && <span className="text-xs text-positif">À jour</span>}
    </form>
  );
}
