"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { detecteurSecousse } from "@/lib/secousse";

const STORAGE_KEY = "patrimo:hide-amounts";
// Option « secouer pour masquer » (#45), propre à l'appareil.
const SECOUSSE_KEY = "patrimo:secousse";

type PrivacyContextValue = {
  hidden: boolean;
  toggle: () => void;
  secousse: boolean;
  setSecousse: (actif: boolean) => void;
};

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

function ecrire(cle: string, valeur: boolean) {
  try {
    window.localStorage.setItem(cle, valeur ? "1" : "0");
  } catch {
    // navigation privée / storage désactivé : réglage non mémorisé.
  }
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const [secousse, setSecousseEtat] = useState(false);

  // Lu après montage (pas en SSR) pour éviter un flash de contenu masqué —
  // le rendu serveur ignore toujours la préférence (localStorage n'existe
  // pas côté serveur).
  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(STORAGE_KEY) === "1");
      setSecousseEtat(window.localStorage.getItem(SECOUSSE_KEY) === "1");
    } catch {
      // navigation privée / storage désactivé : reste affiché par défaut.
    }
  }, []);

  // La secousse masque seulement, jamais ne réaffiche : un geste accidentel
  // (transports, marche) n'expose rien.
  useEffect(() => {
    if (!secousse || typeof DeviceMotionEvent === "undefined") return;
    const detecter = detecteurSecousse();
    const surMouvement = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (a && detecter({ x: a.x, y: a.y, z: a.z }, e.timeStamp)) {
        setHidden(true);
        ecrire(STORAGE_KEY, true);
      }
    };
    window.addEventListener("devicemotion", surMouvement);
    return () => window.removeEventListener("devicemotion", surMouvement);
  }, [secousse]);

  function toggle() {
    setHidden((prev) => {
      ecrire(STORAGE_KEY, !prev);
      return !prev;
    });
  }

  function setSecousse(actif: boolean) {
    ecrire(SECOUSSE_KEY, actif);
    setSecousseEtat(actif);
  }

  return <PrivacyContext.Provider value={{ hidden, toggle, secousse, setSecousse }}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error("usePrivacy() doit être appelé sous PrivacyProvider.");
  return ctx;
}
