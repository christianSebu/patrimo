import Link from "next/link";
import { listRecurrents } from "@/lib/data/recurrents";
import type { OwnerFilter } from "@/lib/data/dashboard";
import type { Recurrent } from "@/lib/recurrents";
import { Amount } from "@/components/amount";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { formatDate } from "@/lib/format";
import { ignorerRecurrentAction } from "./actions";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

function Ligne({ r, ignore }: { r: Recurrent; ignore: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium" title={r.libelle}>
          {r.cle}
        </div>
        <div className="text-xs text-muted-foreground">
          {r.categorie ?? "Sans catégorie"} · {r.frequence} · {r.occurrences} prélèvements · dernier le {formatDate(r.derniere)}
          {!ignore && ` · prochain vers le ${formatDate(r.prochaine)}`}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-semibold tabular-nums">
          <Amount value={r.montant} />
        </div>
        {r.frequence === "annuel" && (
          <div className="text-xs text-muted-foreground">
            soit <Amount value={r.mensuel} />/mois
          </div>
        )}
      </div>
      <form action={ignorerRecurrentAction.bind(null, r.cle, !ignore)}>
        <BoutonEnvoi
          title={ignore ? "Remettre dans la liste" : "Ce n'est pas une dépense récurrente"}
          className="rounded-lg border border-input px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {ignore ? "Rétablir" : "Ignorer"}
        </BoutonEnvoi>
      </form>
    </div>
  );
}

export default async function RecurrentsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const sp = await searchParams;
  const filter: OwnerFilter = (["PERSONNEL", "PROFESSIONNEL", "CONSOLIDE"] as OwnerFilter[]).includes(sp.vue as OwnerFilter)
    ? (sp.vue as OwnerFilter)
    : "PERSONNEL";
  const { actifs, ignores } = await listRecurrents(filter);
  const totalMensuel = Math.round(actifs.reduce((s, r) => s + r.mensuel, 0) * 100) / 100;
  const prochaines = [...actifs].sort((a, b) => a.prochaine.getTime() - b.prochaine.getTime()).slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dépenses récurrentes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Abonnements, échéances et prélèvements repérés automatiquement : même commerçant, montant stable, tous les mois
            ou tous les ans.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/recurrents?vue=${f.value}`}
              className={`rounded px-2.5 py-1 transition-colors ${
                filter === f.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      {actifs.length === 0 ? (
        <p className="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground shadow-[var(--shadow-card)]">
          Aucune dépense récurrente repérée pour cette vue. Il faut au moins 3 prélèvements mensuels (ou 2 annuels) d&apos;un
          même commerçant sur les comptes synchronisés.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Total par mois</div>
              <div className="text-xl font-semibold tabular-nums">
                <Amount value={totalMensuel} />
              </div>
              <div className="text-xs text-muted-foreground">
                {actifs.length} dépense{actifs.length > 1 ? "s" : ""} récurrente{actifs.length > 1 ? "s" : ""}, annuelles
                ramenées au mois
              </div>
            </div>
            <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">Prochains prélèvements</div>
              <ul className="mt-1 space-y-0.5 text-sm">
                {prochaines.map((r) => (
                  <li key={r.cle} className="flex justify-between gap-3">
                    <span className="truncate text-muted-foreground">
                      {formatDate(r.prochaine)} · {r.cle}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <Amount value={r.montant} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="divide-y divide-border rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
            {actifs.map((r) => (
              <Ligne key={r.cle} r={r} ignore={false} />
            ))}
          </div>
        </>
      )}

      {ignores.length > 0 && (
        <details className="rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          <summary className="cursor-pointer px-4 py-3 text-sm text-muted-foreground">
            {ignores.length} ignorée{ignores.length > 1 ? "s" : ""}
          </summary>
          <div className="divide-y divide-border border-t border-border">
            {ignores.map((r) => (
              <Ligne key={r.cle} r={r} ignore />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
