"use client";

import { useEffect, useRef } from "react";

// Carte du marché de TradingView (widget gratuit, sans clé) : le script lit sa
// configuration en JSON dans sa propre balise et crée une iframe à côté.
const SCRIPTS = {
  actions: "https://s3.tradingview.com/external-embedding/embed-widget-stock-heatmap.js",
  crypto: "https://s3.tradingview.com/external-embedding/embed-widget-crypto-coins-heatmap.js",
};

function themeCourant(): "dark" | "light" {
  const force = document.documentElement.getAttribute("data-theme");
  if (force === "dark" || force === "light") return force;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function HeatmapTradingView({ marche, indice }: { marche: "actions" | "crypto"; indice?: string }) {
  const conteneur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cible = conteneur.current;
    if (!cible) return;
    const commun = {
      locale: "fr",
      colorTheme: themeCourant(),
      isTransparent: true,
      hasTopBar: false,
      isDataSetEnabled: false,
      isZoomEnabled: true,
      hasSymbolTooltip: true,
      isMonoSize: false,
      symbolUrl: "",
      width: "100%",
      height: "100%",
    };
    const config =
      marche === "actions"
        ? { ...commun, exchanges: [], dataSource: indice, grouping: "sector", blockSize: "market_cap_basic", blockColor: "change" }
        : { ...commun, dataSource: "Crypto", blockSize: "market_cap_calc", blockColor: "24h_close_change|5" };
    const script = document.createElement("script");
    script.src = SCRIPTS[marche];
    script.async = true;
    script.innerHTML = JSON.stringify(config);
    cible.replaceChildren(Object.assign(document.createElement("div"), { className: "tradingview-widget-container__widget h-full" }), script);
    return () => cible.replaceChildren();
  }, [marche, indice]);

  return <div ref={conteneur} className="tradingview-widget-container h-full" />;
}
