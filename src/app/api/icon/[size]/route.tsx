import { ImageResponse } from "next/og";

// Icône de l'app générée à la volée (pas de fichier PNG à maintenir) —
// sert à la fois de favicon, d'icône iOS et d'icônes de manifest PWA
// (§ ticket "Transformer Patrimo en PWA"). Une seule route, taille en
// paramètre, palette identique à l'accent de l'app (src/app/globals.css).
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const dimension = Math.min(Math.max(Number(size) || 512, 16), 512);
  // Marge proportionnelle pour rester lisible même recadré en cercle
  // (icônes "maskable" Android).
  const fontSize = Math.round(dimension * 0.56);

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#5b4bd6",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize,
            fontWeight: 700,
            fontFamily: "sans-serif",
            color: "#ffffff",
          }}
        >
          P
        </div>
      </div>
    ),
    { width: dimension, height: dimension }
  );
}
