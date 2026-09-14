import { NextResponse } from "next/server";
import { runDailySync } from "@/lib/data/sync";

// Appelé quotidiennement par Vercel Cron (voir vercel.json). Vercel ajoute
// automatiquement `Authorization: Bearer $CRON_SECRET` sur ces requêtes
// quand la variable d'env CRON_SECRET est configurée — on la vérifie pour
// que personne d'autre ne puisse déclencher la synchro depuis cette URL
// publique (exclue de l'auth middleware, cf. middleware.ts).
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await runDailySync();
  const errors = results.filter((r) => r.status === "error");

  return NextResponse.json({ total: results.length, errors: errors.length, results });
}
