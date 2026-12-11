import { NextResponse } from "next/server";
import { cronAutorise } from "@/lib/cron-auth";
import { runDailySync } from "@/lib/data/sync";
import { mettreAJourCompositions } from "@/lib/data/diversification";

// Appelé quotidiennement par Vercel Cron (voir vercel.json). Vercel ajoute
// automatiquement `Authorization: Bearer $CRON_SECRET` sur ces requêtes
// quand la variable d'env CRON_SECRET est configurée — on la vérifie pour
// que personne d'autre ne puisse déclencher la synchro depuis cette URL
// publique (exclue de l'auth middleware, cf. middleware.ts).
// 300 s (plafond Vercel) : banques, crypto et cours Boursorama passent l'un
// après l'autre ; coupée à 60 s, la tâche laissait les derniers comptes de
// côté sans rien écrire dans les journaux (audit n° 5).
export const maxDuration = 300;

export async function GET(request: Request) {
  // Fermé par défaut : sans CRON_SECRET configuré, personne ne peut déclencher la route.
  if (!cronAutorise(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const report = await runDailySync();
  const errors = report.accounts.filter((r) => r.status === "error");
  // Composition des ETF et fonds de plus d'un mois (page Diversification) ; jamais bloquant.
  const compositions = await mettreAJourCompositions().catch(() => 0);

  return NextResponse.json({
    total: report.accounts.length,
    errors: errors.length,
    connectionsExpiringSoon: report.connectionsExpiringSoon,
    connectionsExpired: report.connectionsExpired,
    expiryEmailsSent: report.expiryEmailsSent,
    alertesEnvoyees: report.alertesEnvoyees,
    compositions,
    results: report.accounts,
  });
}
