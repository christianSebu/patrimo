"use client";

import { useEffect, useRef, useState } from "react";
import { inactif } from "@/lib/session";
import { deconnexionInactivite } from "./session-actions";

const EVENEMENTS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

// Après 15 minutes sans interaction, l'écran est masqué puis la session
// fermée. Vérifié aussi au retour sur l'onglet : sur téléphone, les minuteurs
// sont suspendus quand l'appli est en arrière-plan.
export function VerrouInactivite() {
  const derniere = useRef(0);
  const [verrouille, setVerrouille] = useState(false);

  useEffect(() => {
    derniere.current = Date.now();
    const activite = () => {
      derniere.current = Date.now();
    };
    const verifier = () => {
      if (!inactif(derniere.current, Date.now())) return;
      setVerrouille(true);
      void deconnexionInactivite();
    };
    for (const e of EVENEMENTS) window.addEventListener(e, activite, { passive: true });
    document.addEventListener("visibilitychange", verifier);
    const minuteur = window.setInterval(verifier, 30_000);
    return () => {
      for (const e of EVENEMENTS) window.removeEventListener(e, activite);
      document.removeEventListener("visibilitychange", verifier);
      window.clearInterval(minuteur);
    };
  }, []);

  if (!verrouille) return null;
  return (
    <div role="alert" className="fixed inset-0 z-[100] flex items-center justify-center bg-background text-sm text-muted-foreground">
      Session fermée après 15 minutes d&apos;inactivité…
    </div>
  );
}
