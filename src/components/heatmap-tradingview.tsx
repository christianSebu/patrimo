"use client";

import { useEffect, useState } from "react";

// Carte du marché de TradingView (gratuite, sans clé), intégrée directement
// par son iframe : réglages passés dans le hash de l'URL, comme le fait leur
// script d'intégration, mais taille et indice maîtrisés ici (le script
// ignorait la hauteur du cadre et revenait au S&P 500).
const PAGES = {
  actions: "https://www.tradingview-widget.com/embed-widget/stock-heatmap/?locale=fr",
  crypto: "https://www.tradingview-widget.com/embed-widget/crypto-coins-heatmap/?locale=fr",
};

// La carte lit l'indice, la taille, la couleur et le regroupement dans
// l'adresse (dataset, size, color, group) avant le hash : sans eux, elle
// retombe sur le S&P 500.
function parametres(r: { dataSource?: string; blockSize: string; blockColor: string; grouping?: string }): string {
  const p = new URLSearchParams({ size: r.blockSize, color: r.blockColor });
  if (r.dataSource) p.set("dataset", r.dataSource);
  if (r.grouping) p.set("group", r.grouping);
  return p.toString();
}

function themeCourant(): "dark" | "light" {
  const force = document.documentElement.getAttribute("data-theme");
  if (force === "dark" || force === "light") return force;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function HeatmapTradingView({ marche, indice }: { marche: "actions" | "crypto"; indice?: string }) {
  // Thème lu après montage (le serveur ne connaît pas la préférence du système).
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);
  useEffect(() => setTheme(themeCourant()), []);
  if (!theme) return null;

  const commun = {
    colorTheme: theme,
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
  const reglages =
    marche === "actions"
      ? { ...commun, exchanges: [], dataSource: indice, grouping: "sector", blockSize: "market_cap_basic", blockColor: "change" }
      : { ...commun, dataSource: "Crypto", blockSize: "market_cap_calc", blockColor: "24h_close_change|5" };

  return (
    <iframe
      key={`${marche}-${indice}-${theme}`}
      title={marche === "actions" ? `Carte du marché : ${indice}` : "Carte du marché des cryptos"}
      src={`${PAGES[marche]}&${parametres(reglages)}#${encodeURIComponent(JSON.stringify(reglages))}`}
      className="block h-full w-full border-0"
    />
  );
}
