import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // En-têtes de protection sur toutes les pages : Patrimo ne peut pas être
  // affiché dans un cadre d'un autre site (clickjacking), le type des fichiers
  // n'est pas deviné, l'adresse complète n'est pas transmise aux autres sites.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  // La page Transactions a été répartie entre les comptes et le budget :
  // anciens liens et notifications déjà reçues.
  async redirects() {
    return [
      { source: "/transactions", destination: "/budget", permanent: false },
      // Valorisation : saisie déplacée dans la fiche de chaque compte et de chaque bien.
      { source: "/valorisation", destination: "/actifs", permanent: false },
    ];
  },
};

export default nextConfig;
