"use client";

import Link from "next/link";
import { useActionState } from "react";
import { demanderReinitialisationAction, reinitialiserAction, type EtatReinit } from "./reinitialisation-actions";

const CHAMP =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const BOUTON =
  "w-full rounded-full bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50";
const RETOUR = <Link href="/connexion" className="block text-center text-sm text-muted-foreground hover:underline">Retour à la connexion</Link>;

export function FormulaireOubli() {
  const [etat, envoyer, enCours] = useActionState<EtatReinit, FormData>(demanderReinitialisationAction, {});
  if (etat.envoye) {
    return (
      <div className="space-y-3 text-sm">
        <p>Si ce compte existe, un email avec un lien de réinitialisation vient d&apos;être envoyé. Le lien est valable 30 minutes.</p>
        {RETOUR}
      </div>
    );
  }
  return (
    <form action={envoyer} className="space-y-3">
      <input type="email" name="email" required autoFocus autoComplete="email" placeholder="ton@email.com" aria-label="Email" className={CHAMP} />
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
      <button type="submit" disabled={enCours} className={BOUTON}>Recevoir un lien</button>
      {RETOUR}
    </form>
  );
}

export function FormulaireNouveauMotDePasse({ jeton }: { jeton: string }) {
  const [etat, envoyer, enCours] = useActionState<EtatReinit, FormData>(reinitialiserAction, {});
  return (
    <form action={envoyer} className="space-y-3">
      <input type="hidden" name="jeton" value={jeton} />
      <input type="password" name="motDePasse" required minLength={8} autoFocus autoComplete="new-password" placeholder="Nouveau mot de passe (8 caractères minimum)" aria-label="Nouveau mot de passe" className={CHAMP} />
      <input type="password" name="confirmation" required minLength={8} autoComplete="new-password" placeholder="Confirmation" aria-label="Confirmation" className={CHAMP} />
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
      <button type="submit" disabled={enCours} className={BOUTON}>Enregistrer le mot de passe</button>
      {RETOUR}
    </form>
  );
}
