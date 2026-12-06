"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { COOKIE_THEME } from "@/lib/theme-cookie";

// Ancien emplacement du choix (avant le cookie), repris une fois.
const ANCIEN_STOCKAGE = "patrimo:theme";

type Theme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.cookie = `${COOKIE_THEME}=${theme}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  // Lu après montage (le layout serveur a déjà posé l'attribut d'après le
  // cookie — ceci ne fait que synchroniser l'état React du bouton).
  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "light" || current === "dark") {
      setTheme(current);
      return;
    }
    try {
      const ancien = window.localStorage.getItem(ANCIEN_STOCKAGE);
      if (ancien === "light" || ancien === "dark") {
        applyTheme(ancien);
        setTheme(ancien);
        window.localStorage.removeItem(ANCIEN_STOCKAGE);
        return;
      }
    } catch {
      // stockage indisponible : rien à reprendre.
    }
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(prefersDark ? "dark" : "light");
  }, []);

  function toggle() {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      applyTheme(next);
      return next;
    });
  }

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme() doit être appelé sous ThemeProvider.");
  return ctx;
}
