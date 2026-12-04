import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La page Transactions a été répartie entre les comptes et le budget :
  // anciens liens et notifications déjà reçues.
  async redirects() {
    return [{ source: "/transactions", destination: "/budget", permanent: false }];
  },
};

export default nextConfig;
