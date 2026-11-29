import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Patrimo",
    short_name: "Patrimo",
    description: "Suivi de patrimoine personnel",
    start_url: "/tableau-de-bord",
    display: "standalone",
    background_color: "#0e0e13",
    theme_color: "#5b4bd6",
    icons: [
      { src: "/api/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/api/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
