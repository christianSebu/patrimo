"use client";

import { useEffect, useState } from "react";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { connexionCleAction, optionsConnexionAction } from "./cle-actions";

// Connexion d'un toucher (empreinte, visage) avec une clé d'accès enregistrée.
export function BoutonCle({ callbackUrl }: { callbackUrl: string }) {
  const [compatible, setCompatible] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => setCompatible(browserSupportsWebAuthn()), []);
  if (!compatible) return null;

  async function seConnecter() {
    setEnCours(true);
    setErreur("");
    try {
      const o = await optionsConnexionAction();
      if (!o.options) return setErreur(o.erreur ?? "Indisponible.");
      const reponse = await startAuthentication({ optionsJSON: o.options });
      const r = await connexionCleAction(JSON.stringify(reponse), callbackUrl);
      if (r.erreur) setErreur(r.erreur);
    } catch (e) {
      // Annulé par l'utilisateur ou refusé par l'appareil.
      setErreur(e instanceof Error && e.name === "NotAllowedError" ? "Connexion annulée." : "Clé d'accès indisponible sur cet appareil.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={seConnecter}
        disabled={enCours}
        className="w-full rounded-full border border-input px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
      >
        Se connecter avec l&apos;empreinte ou le visage
      </button>
      {erreur && <p className="text-center text-sm text-negatif">{erreur}</p>}
      <p className="text-center text-xs text-muted-foreground">ou</p>
    </div>
  );
}
