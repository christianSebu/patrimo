"use client";

import { useActionState, useState } from "react";
import { signInWithPassword, type EtatConnexion } from "./actions";

const CHAMP =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

// Email et mot de passe gardés dans l'état : React vide les champs après une
// action, et l'étape du code renvoie les trois ensemble.
export function FormulaireConnexion({ callbackUrl, erreurInitiale }: { callbackUrl: string; erreurInitiale: boolean }) {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [etat, envoyer, enCours] = useActionState<EtatConnexion, FormData>(
    signInWithPassword,
    erreurInitiale ? { erreur: "Email ou mot de passe incorrect." } : {}
  );
  const etapeCode = etat.etape === "code";

  return (
    <form action={envoyer} className="space-y-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div className={etapeCode ? "hidden" : "space-y-3"}>
        <label htmlFor="email" className="sr-only">Email</label>
        <input id="email" type="email" name="email" required autoFocus autoComplete="email" placeholder="ton@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className={CHAMP} />
        <label htmlFor="password" className="sr-only">Mot de passe</label>
        <input id="password" type="password" name="password" required autoComplete="current-password" placeholder="Mot de passe" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} className={CHAMP} />
      </div>
      {etapeCode && (
        <div className="space-y-2">
          <label htmlFor="code" className="text-sm text-muted-foreground">
            Code à 6 chiffres de ton application d&apos;authentification (ou un code de secours)
          </label>
          <input id="code" name="code" required autoFocus autoComplete="one-time-code" inputMode="text" placeholder="123 456" className={`${CHAMP} tracking-widest`} />
        </div>
      )}
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
      <button
        type="submit"
        disabled={enCours}
        className="w-full rounded-full bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {etapeCode ? "Valider le code" : "Se connecter"}
      </button>
    </form>
  );
}
