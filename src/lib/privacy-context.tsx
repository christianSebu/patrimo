"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const STORAGE_KEY = "patrimo:hide-amounts";

type PrivacyContextValue = {
  hidden: boolean;
  toggle: () => void;
};

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);

  // Lu après montage (pas en SSR) pour éviter un flash de contenu masqué —
  // le rendu serveur ignore toujours la préférence (localStorage n'existe
  // pas côté serveur).
  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // navigation privée / storage désactivé : reste affiché par défaut.
    }
  }, []);

  function toggle() {
    setHidden((prev) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, !prev ? "1" : "0");
      } catch {
        // navigation privée / storage désactivé : réglage non mémorisé.
      }
      return !prev;
    });
  }

  return <PrivacyContext.Provider value={{ hidden, toggle }}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error("usePrivacy() doit être appelé sous PrivacyProvider.");
  return ctx;
}
