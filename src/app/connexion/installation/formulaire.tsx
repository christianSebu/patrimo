"use client";

import { useActionState } from "react";
import { installerAction, type EtatInstallation } from "../installation-actions";

const CHAMP =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

export function FormulaireInstallation({ emailAutorise }: { emailAutorise: string }) {
  const [etat, envoyer, enCours] = useActionState<EtatInstallation, FormData>(installerAction, {});
  return (
    <form action={envoyer} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Première utilisation : créez votre compte. Le jeton d&apos;installation est celui saisi au déploiement (INSTALL_TOKEN).
      </p>
      <input type="password" name="jeton" required autoFocus autoComplete="off" placeholder="Jeton d'installation" aria-label="Jeton d'installation" className={CHAMP} />
      <input type="email" name="email" required autoComplete="email" defaultValue={emailAutorise} placeholder="ton@email.com" aria-label="Email" className={CHAMP} />
      <input type="password" name="motDePasse" required minLength={8} autoComplete="new-password" placeholder="Mot de passe (8 caractères minimum)" aria-label="Mot de passe" className={CHAMP} />
      <input type="password" name="confirmation" required minLength={8} autoComplete="new-password" placeholder="Confirmation" aria-label="Confirmation" className={CHAMP} />
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
      <button
        type="submit"
        disabled={enCours}
        className="w-full rounded-full bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        Créer mon compte
      </button>
    </form>
  );
}
