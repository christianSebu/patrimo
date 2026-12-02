import Link from "next/link";
import { getBudgetOverview } from "@/lib/data/budget";
import type { OwnerFilter } from "@/lib/data/dashboard";
import { Amount } from "@/components/amount";
import {
  periodeBudget,
  moisVersParam,
  moisDecale,
  tauxEpargne,
  ecart,
  etatPlafond,
  TYPES_PERIODE,
  type TypePeriode,
} from "@/lib/budget-calcul";
import { enregistrerPlafondsAction, copierMoisPrecedentAction } from "./actions";
import { BoutonEnvoi } from "@/components/bouton-envoi";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

const PERIODES: Record<TypePeriode, string> = { mois: "Mois", "3mois": "3 mois", annee: "Année" };

const moisFormat = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const moisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });

function Ecart({ actuel, precedent, inverse = false }: { actuel: number; precedent: number; inverse?: boolean }) {
  const e = ecart(actuel, precedent);
  if (e.montant === 0) return <span className="text-xs text-muted-foreground">= période précédente</span>;
  // Plus de dépenses = mauvais signe ; plus de revenus ou d'épargne = bon signe.
  const bon = inverse ? e.montant < 0 : e.montant > 0;
  return (
    <span className={`text-xs ${bon ? "text-positif" : "text-negatif"}`}>
      {e.montant > 0 ? "+" : ""}
      <Amount value={e.montant} />
      {e.pourcent !== null && ` (${e.pourcent > 0 ? "+" : ""}${e.pourcent} %)`} vs période précédente
    </span>
  );
}

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; mois?: string; periode?: string }>;
}) {
  const sp = await searchParams;
  const filter: OwnerFilter = (["PERSONNEL", "PROFESSIONNEL", "CONSOLIDE"] as OwnerFilter[]).includes(sp.vue as OwnerFilter)
    ? (sp.vue as OwnerFilter)
    : "CONSOLIDE";
  const typePeriode: TypePeriode = (TYPES_PERIODE as readonly string[]).includes(sp.periode ?? "")
    ? (sp.periode as TypePeriode)
    : "mois";
  const periode = periodeBudget(sp.mois, typePeriode);
  const moisParam = moisVersParam(periode.mois);

  const lien = (changes: { vue?: string; mois?: Date; periode?: TypePeriode }) =>
    `/budget?vue=${changes.vue ?? filter}&mois=${moisVersParam(changes.mois ?? periode.mois)}&periode=${changes.periode ?? typePeriode}`;
  const pas = typePeriode === "annee" ? 12 : 1;

  const overview = await getBudgetOverview(filter, periode);
  const { actuel, precedent, plafonds } = overview;
  const taux = tauxEpargne(actuel);
  const excedent = Math.round((actuel.revenus - actuel.depenses) * 100) / 100;
  const vide = actuel.revenus === 0 && actuel.depenses === 0 && actuel.epargne === 0;

  const libellePeriode =
    typePeriode === "mois"
      ? moisFormat.format(periode.mois)
      : typePeriode === "annee"
        ? String(periode.mois.getUTCFullYear())
        : `${moisCourt.format(periode.debut)} → ${moisCourt.format(periode.mois)}`;

  // Répartition : catégories dépensées + catégories avec un plafond mais encore rien dépensé.
  const nomsCategories = new Map(overview.categoriesDepense.map((c) => [c.id, c.name]));
  const precedentParCategorie = new Map(precedent.parCategorie.map((c) => [c.categoryId, c.value]));
  const lignes = [
    ...actuel.parCategorie,
    ...[...plafonds.keys()]
      .filter((id) => !actuel.parCategorie.some((c) => c.categoryId === id))
      .map((id) => ({ categoryId: id, categoryName: nomsCategories.get(id) ?? "Catégorie", value: 0 })),
  ];
  const maxCategoryValue = Math.max(...lignes.map((c) => c.value), 1);
  const totalPlafonds = [...plafonds.values()].reduce((s, v) => s + v, 0);

  const enregistrer = enregistrerPlafondsAction.bind(null, filter, moisParam);
  const copier = copierMoisPrecedentAction.bind(null, filter, moisParam);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Budget</h1>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={lien({ vue: f.value })}
              className={`rounded px-2.5 py-1 transition-colors ${
                filter === f.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={lien({ mois: moisDecale(periode.mois, -pas) })}
            aria-label="Période précédente"
            className="rounded-lg border border-input px-2.5 py-1 text-sm transition-colors hover:bg-muted"
          >
            ←
          </Link>
          <span className="min-w-40 text-center font-serif text-lg font-semibold capitalize">{libellePeriode}</span>
          <Link
            href={lien({ mois: moisDecale(periode.mois, pas) })}
            aria-label="Période suivante"
            className="rounded-lg border border-input px-2.5 py-1 text-sm transition-colors hover:bg-muted"
          >
            →
          </Link>
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {TYPES_PERIODE.map((t) => (
            <Link
              key={t}
              href={lien({ periode: t })}
              className={`rounded px-2.5 py-1 transition-colors ${
                typePeriode === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {PERIODES[t]}
            </Link>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Calculé uniquement sur les comptes de la vie courante — {overview.includedAccounts.length} compte
        {overview.includedAccounts.length > 1 ? "s" : ""} pris en compte, {overview.excludedAccounts.length} exclu
        {overview.excludedAccounts.length > 1 ? "s" : ""}.
      </p>

      {overview.nonCategorisees.nombre > 0 && (
        <Link
          href="/transactions?uncategorized=1"
          className="block rounded-lg border border-alerte/40 bg-alerte/10 px-3 py-2 text-sm transition-colors hover:bg-alerte/15"
        >
          {overview.nonCategorisees.nombre} transaction{overview.nonCategorisees.nombre > 1 ? "s" : ""} non catégorisée
          {overview.nonCategorisees.nombre > 1 ? "s" : ""} (<Amount value={overview.nonCategorisees.montant} />) ne{" "}
          {overview.nonCategorisees.nombre > 1 ? "sont" : "est"} pas comptée{overview.nonCategorisees.nombre > 1 ? "s" : ""}{" "}
          sur cette période — les catégoriser →
        </Link>
      )}

      {vide ? (
        <p className="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground shadow-[var(--shadow-card)]">
          Aucune transaction catégorisée sur cette période pour les comptes de la vie courante.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
            <div className="text-xs text-muted-foreground">Revenus</div>
            <div className="text-xl font-semibold tabular-nums text-positif">
              <Amount value={actuel.revenus} />
            </div>
            {overview.revenuAttendu !== null && (
              <div className="text-xs text-muted-foreground">
                attendu <Amount value={overview.revenuAttendu} />
              </div>
            )}
            <Ecart actuel={actuel.revenus} precedent={precedent.revenus} />
          </div>
          <div className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
            <div className="text-xs text-muted-foreground">Dépenses</div>
            <div className="text-xl font-semibold tabular-nums">
              <Amount value={actuel.depenses} />
            </div>
            {totalPlafonds > 0 && (
              <div className="text-xs text-muted-foreground">
                sur <Amount value={totalPlafonds} /> budgétés
              </div>
            )}
            <Ecart actuel={actuel.depenses} precedent={precedent.depenses} inverse />
          </div>
          <div
            className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]"
            title="Taux d'épargne = versements catégorisés « Épargne » (livrets, PEA, assurance-vie, PER…) ÷ revenus"
          >
            <div className="text-xs text-muted-foreground">Épargné et investi</div>
            <div className="text-xl font-semibold tabular-nums">
              <Amount value={actuel.epargne} />
            </div>
            <div className="text-xs text-muted-foreground">
              taux d&apos;épargne {taux.reel === null ? "—" : `${taux.reel} %`} ⓘ
            </div>
            <Ecart actuel={actuel.epargne} precedent={precedent.epargne} />
          </div>
          <div
            className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]"
            title="Excédent de trésorerie = revenus − dépenses (ce qui reste, épargné ou non). Taux d'épargne possible = excédent ÷ revenus"
          >
            <div className="text-xs text-muted-foreground">Excédent de trésorerie</div>
            <div className={`text-xl font-semibold tabular-nums ${excedent < 0 ? "text-negatif" : "text-positif"}`}>
              <Amount value={excedent} />
            </div>
            <div className="text-xs text-muted-foreground">
              taux d&apos;épargne possible {taux.possible === null ? "—" : `${taux.possible} %`} ⓘ
            </div>
          </div>
        </div>
      )}

      {lignes.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Dépenses par catégorie</h2>
          <div className="space-y-3">
            {lignes.map((row) => {
              const plafond = plafonds.get(row.categoryId);
              const etat = plafond !== undefined ? etatPlafond(row.value, plafond) : null;
              const couleur =
                etat?.etat === "depasse" ? "bg-negatif" : etat?.etat === "alerte" ? "bg-alerte" : "bg-primary";
              const largeur = etat
                ? Math.min(etat.ratio * 100, 100)
                : Math.max((row.value / maxCategoryValue) * 100, 2);
              const avant = precedentParCategorie.get(row.categoryId) ?? 0;
              return (
                <div key={row.categoryId}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{row.categoryName}</span>
                    <span className="shrink-0 tabular-nums">
                      <Amount value={row.value} />
                      {plafond !== undefined && (
                        <span className="text-muted-foreground">
                          {" "}
                          / <Amount value={plafond} />
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${couleur}`} style={{ width: `${largeur}%` }} />
                  </div>
                  <div className="mt-0.5 flex justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">
                      {avant > 0 || row.value > 0 ? <Ecart actuel={row.value} precedent={avant} inverse /> : null}
                    </span>
                    {etat && (
                      <span className={etat.etat === "depasse" ? "text-negatif" : etat.etat === "alerte" ? "text-alerte" : "text-muted-foreground"}>
                        {etat.etat === "depasse" ? (
                          <>
                            dépassé de <Amount value={-etat.reste} />
                          </>
                        ) : (
                          <>
                            reste <Amount value={etat.reste} />
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {typePeriode === "mois" && (
        <details className="rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            Plafonds de {moisFormat.format(periode.mois)}
            <span className="ml-2 font-normal text-muted-foreground">
              {plafonds.size > 0 ? `${plafonds.size} catégorie${plafonds.size > 1 ? "s" : ""} budgétée${plafonds.size > 1 ? "s" : ""}` : "aucun plafond défini"}
            </span>
          </summary>
          <div className="space-y-4 border-t border-border p-4">
            <form action={copier}>
              <BoutonEnvoi className="rounded-lg border border-input px-3 py-1.5 text-xs transition-colors hover:bg-muted">
                Copier les plafonds de {moisFormat.format(moisDecale(periode.mois, -1))}
              </BoutonEnvoi>
            </form>
            <form action={enregistrer} className="space-y-3">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">Revenu attendu</span>
                <input
                  name="revenuAttendu"
                  inputMode="decimal"
                  defaultValue={overview.revenuAttendu ?? ""}
                  placeholder="—"
                  className="w-32 rounded-lg border border-input bg-transparent px-2 py-1 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {overview.categoriesDepense.map((c) => (
                  <label key={c.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{c.name}</span>
                    <input
                      name={`plafond_${c.id}`}
                      inputMode="decimal"
                      defaultValue={plafonds.get(c.id) ?? ""}
                      placeholder="—"
                      className="w-32 rounded-lg border border-input bg-transparent px-2 py-1 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Laisser un champ vide retire le plafond de la catégorie.</p>
              <BoutonEnvoi
                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
              >
                Enregistrer les plafonds
              </BoutonEnvoi>
            </form>
          </div>
        </details>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Comptes pris en compte</h2>
          {overview.includedAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun.</p>
          ) : (
            <div className="divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
              {overview.includedAccounts.map((a) => (
                <Link key={a.id} href={`/comptes/${a.id}`} className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-muted">
                  <span>{a.label}</span>
                  <span className="text-muted-foreground">{a.institutionName}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Comptes exclus</h2>
          {overview.excludedAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun.</p>
          ) : (
            <div className="divide-y divide-border rounded-card border border-border bg-card text-sm shadow-[var(--shadow-card)]">
              {overview.excludedAccounts.map((a) => (
                <Link key={a.id} href={`/comptes/${a.id}`} className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-muted">
                  <span>{a.label}</span>
                  <span className="text-muted-foreground">{a.institutionName}</span>
                </Link>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Modifiable depuis la fiche de chaque compte (&laquo;&nbsp;Compte de la vie courante&nbsp;&raquo;).
          </p>
        </div>
      </div>
    </div>
  );
}
