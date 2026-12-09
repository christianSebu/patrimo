"use client";

import { useActionState } from "react";
import { updateProfil, type EtatProfil } from "./actions";

const CHAMP =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

type Profil = { prenom: string; nom: string; email: string; telephone: string };

export function ProfilForm({ profil }: { profil: Profil }) {
  const [etat, envoyer, enCours] = useActionState<EtatProfil, FormData>(updateProfil, {});

  return (
    <form action={envoyer} className="max-w-sm space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs text-muted-foreground">
          Prénom
          <input name="prenom" required maxLength={60} autoComplete="given-name" defaultValue={profil.prenom} className={CHAMP} />
        </label>
        <label className="space-y-1 text-xs text-muted-foreground">
          Nom
          <input name="nom" required maxLength={60} autoComplete="family-name" defaultValue={profil.nom} className={CHAMP} />
        </label>
      </div>
      <label className="block space-y-1 text-xs text-muted-foreground">
        Adresse email
        <input value={profil.email} readOnly aria-readonly className={`${CHAMP} cursor-not-allowed opacity-70`} />
        <span className="block">Identifiant de connexion : il se change dans la configuration (AUTH_ALLOWED_EMAIL).</span>
      </label>
      <label className="block space-y-1 text-xs text-muted-foreground">
        Téléphone (facultatif)
        <input name="telephone" type="tel" maxLength={20} autoComplete="tel" placeholder="06 12 34 56 78" defaultValue={profil.telephone} className={CHAMP} />
      </label>
      {etat.error && <p className="text-sm text-negatif">{etat.error}</p>}
      {etat.success && <p className="text-sm text-positif">Profil mis à jour.</p>}
      <button
        type="submit"
        disabled={enCours}
        className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        Enregistrer
      </button>
    </form>
  );
}
