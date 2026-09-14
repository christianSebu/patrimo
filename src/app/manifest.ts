import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Patrimo",
    short_name: "Patrimo",
    description: "Suivi de patrimoine personnel",
    start_url: "/",
    display: "standalone",
    background_color: "#17110b",
    theme_color: "#a3652c",
    icons: [
      { src: "/api/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
