import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "@/lib/theme-context";
import "./globals.css";

// Posé avant l'hydratation React pour éviter un flash du mauvais thème :
// lit la préférence enregistrée et stampe l'attribut avant le premier
// paint. Sans préférence enregistrée, on laisse la media query
// prefers-color-scheme faire son travail normalement.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("patrimo:theme");
    if (stored === "light" || stored === "dark") {
      document.documentElement.setAttribute("data-theme", stored);
    }
  } catch (e) {}
})();
`;

// Thème Pétrole et sable (#39) : Geist partout, montants compris (chiffres tabulaires).
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Patrimo",
  description: "Agrégateur patrimonial personnel",
  // Usage personnel : aucune page (vitrine comprise) ne doit être indexée.
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/api/icon/32",
    shortcut: "/api/icon/32",
    apple: "/api/icon/180",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Patrimo",
  },
};

export const viewport: Viewport = {
  themeColor: "#145c5a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Le script juste en dessous pose data-theme sur <html> avant
      // l'hydratation (anti-flash du thème) — React ne peut pas prévoir cet
      // attribut au rendu serveur, donc on lui dit explicitement d'ignorer
      // l'écart sur CET élément plutôt que de désactiver l'hydratation
      // ailleurs (pattern standard, voir next-themes).
      suppressHydrationWarning
    >
      <head>
        {/* next/script « beforeInteractive » : injecté dans le HTML et exécuté avant l'hydratation, sans l'avertissement de React 19 sur les <script> rendus par un composant. */}
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
