import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/lib/theme-context";
import { COOKIE_THEME } from "@/lib/theme-cookie";
import "./globals.css";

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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Thème choisi avec le bouton, posé dès le rendu serveur (pas de flash, pas
  // de script inline) ; sans choix, prefers-color-scheme s'applique.
  const choix = (await cookies()).get(COOKIE_THEME)?.value;
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      data-theme={choix === "light" || choix === "dark" ? choix : undefined}
    >
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
