import { NextResponse } from "next/server";
import { cronAutorise } from "@/lib/cron-auth";
import { runMonthlyEstimaValuations } from "@/lib/data/properties";

// Appelé mensuellement par Vercel Cron (voir vercel.json). Même garde
// CRON_SECRET que /api/cron/sync — voir ce fichier pour le détail.
// L'appel à Estima par bien peut prendre plusieurs secondes (géocodage +
// calcul des comparables) ; avec plusieurs dizaines de biens ça peut monter,
// d'où un maxDuration généreux.
export const maxDuration = 120;

export async function GET(request: Request) {
  // Fermé par défaut : sans CRON_SECRET configuré, personne ne peut déclencher la route.
  if (!cronAutorise(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await runMonthlyEstimaValuations();
  const errors = results.filter((r) => r.status === "error");

  return NextResponse.json({
    total: results.length,
    errors: errors.length,
    results,
  });
}
