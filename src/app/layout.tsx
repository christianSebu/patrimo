import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono, Source_Serif_4 } from "next/font/google";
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

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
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
  themeColor: "#5b4bd6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${plexSans.variable} ${plexMono.variable} ${sourceSerif.variable} h-full antialiased`}
      // Le script juste en dessous pose data-theme sur <html> avant
      // l'hydratation (anti-flash du thème) — React ne peut pas prévoir cet
      // attribut au rendu serveur, donc on lui dit explicitement d'ignorer
      // l'écart sur CET élément plutôt que de désactiver l'hydratation
      // ailleurs (pattern standard, voir next-themes).
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
