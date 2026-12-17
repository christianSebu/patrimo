import Link from "next/link";
import { OngletsTableauDeBord } from "./onglets";
import type { CSSProperties } from "react";
import { lireVue, optionsVues } from "@/lib/vues";
import type { ReactNode } from "react";
import {
  getNetWorthSnapshot,
  getNetWorthVariation,
  getFinancialHealthIndicators,
  getPerformancePlacements,
  getNetWorthHistory,
} from "@/lib/data/dashboard";
import { prisma } from "@/lib/db";
import { listConnectionsNeedingAttention } from "@/lib/data/connections";
import { FISCAL_ENVELOPE_LABELS } from "@/lib/account-labels";
import { formatDate, freshnessOf, formatPourcent, formatNombre } from "@/lib/format";
import { Amount } from "@/components/amount";
import { NetWorthChart } from "@/components/net-worth-chart";
import { AssetClassDonut } from "@/components/asset-class-donut";
import { BarreProportion } from "@/components/barre-proportion";
import { EnTete, Selecteur, Carte, Titre, dateDuJour } from "@/components/mise-en-page";
import { reconnectAccountAction } from "../comptes/actions";

// Mosaïque (#40) : une colonne sur téléphone et tablette, 12 colonnes à
// partir de xl — avec la barre de menu de 240 px, plus tôt les cartes de
// droite seraient trop étroites.

function Variation({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-full bg-muted px-3 py-1 text-xs tabular-nums">
      <span className="mr-1.5 text-muted-foreground">{label}</span>
      {value === null ? (
        <span className="text-muted-foreground">pas assez d&apos;historique</span>
      ) : (
        <span className={`font-medium ${value >= 0 ? "text-positif" : "text-negatif"}`}>
          {value >= 0 ? "+" : ""}
          <Amount value={value} />
        </span>
      )}
    </div>
  );
}

function Ligne({ label, children, title }: { label: ReactNode; children: ReactNode; title?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm" title={title}>
      <span className="text-muted-foreground">{label}</span>
      <span className="shrink-0 text-right tabular-nums">{children}</span>
    </div>
  );
}

function Barres({ lignes }: { lignes: { cle: string; label: string; value: number }[] }) {
  if (lignes.length === 0) return <p className="mt-3 text-sm text-muted-foreground">Aucune donnée</p>;
  const max = Math.max(...lignes.map((r) => r.value), 1);
  return (
    <div className="mt-3 space-y-3">
      {lignes.map((row) => (
        <div key={row.cle}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-muted-foreground">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              <Amount value={row.value} />
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.max((row.value / max) * 100, 2)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

const PAS_ASSEZ = <span className="text-sm text-muted-foreground">pas assez d&apos;historique</span>;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const sp = await searchParams;
  const filter = lireVue(sp.vue, "CONSOLIDE");
  const FILTERS = optionsVues().map((o) => ({ value: o.valeur, label: o.libelle }));

  const [
    snapshot,
    variation,
    personnelSnapshot,
    proSnapshot,
    staleAccounts,
    health,
    connectionsNeedingAttention,
    history,
    placements,
  ] = await Promise.all([
    getNetWorthSnapshot(filter),
    getNetWorthVariation(filter),
    getNetWorthSnapshot("PERSONNEL"),
    getNetWorthSnapshot("PROFESSIONNEL"),
    prisma.account.findMany({
      where: { feedMode: "MANUAL", isActive: true },
      select: { id: true, label: true, lastValuedAt: true },
    }),
    getFinancialHealthIndicators(filter),
    listConnectionsNeedingAttention(),
    getNetWorthHistory(filter),
    getPerformancePlacements(filter),
  ]);

  const staleWarnings = staleAccounts.filter((a) => freshnessOf(a.lastValuedAt) !== "vert");
  const parEnveloppe = [...snapshot.byFiscalEnvelope]
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((r) => ({ cle: r.envelope, label: FISCAL_ENVELOPE_LABELS[r.envelope], value: r.value }));
  const santeVide =
    health.debtRatio === null && health.precaution === null && health.netSavingsThisMonth === null;

  return (
    <div className="space-y-6">
      <EnTete etiquette={`Vue d'ensemble · ${dateDuJour()}`} titre="Tableau de bord">
        <Selecteur
          label="Périmètre"
          options={FILTERS.map((f) => ({ href: `/tableau-de-bord?vue=${f.value}`, label: f.label, actif: filter === f.value }))}
        />
      </EnTete>
      <OngletsTableauDeBord actif="tableau" vue={filter} />

      {(staleWarnings.length > 0 || connectionsNeedingAttention.length > 0) && (
        <div className="apparition space-y-1.5 rounded-2xl border border-alerte/35 bg-alerte/10 px-4 py-2.5 text-sm text-alerte">
          {connectionsNeedingAttention.map((c) => {
            const daysLeft = Math.ceil((c.consentExpiresAt.getTime() - Date.now()) / 86_400_000);
            const accountId = c.accounts[0]?.id;
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span className={c.status === "EXPIRED" ? "text-negatif" : undefined}>
                  Consentement {c.institution.name} —{" "}
                  {c.status === "EXPIRED" ? "expiré, synchro suspendue" : `expire dans ${daysLeft} jour(s)`}
                </span>
                {accountId && (
                  <form
                    action={async () => {
                      "use server";
                      await reconnectAccountAction(accountId);
                    }}
                  >
                    <button type="submit" className="shrink-0 rounded-full border border-current px-3 py-0.5 text-xs">
                      Reconnecter
                    </button>
                  </form>
                )}
              </div>
            );
          })}
          {staleWarnings.length > 0 && (
            <div>
              À valoriser :{" "}
              {staleWarnings.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && " · "}
                  <Link href={`/comptes/${a.id}`} className="underline">
                    {a.label}
                  </Link>{" "}
                  ({a.lastValuedAt ? `depuis le ${formatDate(a.lastValuedAt)}` : "jamais"})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Carte ordre={0} className="flex flex-col xl:col-span-8 xl:row-span-2">
          <Titre>Patrimoine net</Titre>
          <div className="mb-4 mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            <Amount value={snapshot.netWorth} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Variation label="1 mois" value={variation.variation1M} />
            <Variation label="3 mois" value={variation.variation3M} />
            <Variation label="1 an" value={variation.variation1Y} />
          </div>
          {history.length >= 2 ? (
            <div className="-mx-2 mt-5 h-60 xl:h-auto xl:min-h-60 xl:flex-1">
              <NetWorthChart data={history} />
            </div>
          ) : (
            <p className="mt-5 text-xs text-muted-foreground">
              Courbe d&apos;évolution : encore trop peu d&apos;historique (au moins 2 mois nécessaires).
            </p>
          )}
        </Carte>

        <Carte ordre={1} className="xl:col-span-4">
          <Titre>Personnel et professionnel</Titre>
          <BarreProportion gauche={personnelSnapshot.netWorth} droite={proSnapshot.netWorth} />
          <div className="mt-3 space-y-2">
            <Ligne label={<span className="text-foreground">Personnel</span>}>
              <Amount value={personnelSnapshot.netWorth} className="font-semibold" />
            </Ligne>
            <Ligne label="Professionnel (EURL + SCI)">
              <Amount value={proSnapshot.netWorth} className="font-semibold" />
            </Ligne>
          </div>
        </Carte>

        <Carte ordre={2} className="xl:col-span-4">
          <Titre>Répartition des actifs</Titre>
          <div className="mt-3">
            <AssetClassDonut data={snapshot.byAssetClass} />
          </div>
        </Carte>

        <Carte ordre={3} className="xl:col-span-4">
          <Titre>Bilan</Titre>
          <div className="mt-3 space-y-2">
            <Ligne label={<span className="text-foreground">Patrimoine brut</span>}>
              <Amount value={snapshot.grossWorth} className="text-xl font-semibold" />
            </Ligne>
            <Ligne label="Crédits restant dus">
              <Amount value={snapshot.liabilities} />
            </Ligne>
            <Ligne label="Liquide · immobilisé">
              <Amount value={snapshot.liquidVsLocked.liquid} /> · <Amount value={snapshot.liquidVsLocked.locked} />
            </Ligne>
          </div>
        </Carte>

        <Carte ordre={4} className="xl:col-span-4">
          <Titre>Placements</Titre>
          <div title="Plus/moins-value latente des positions dont le prix de revient (PRU) est renseigné sur la fiche du compte">
            {placements.investi > 0 ? (
              <div
                className={`mt-3 text-xl font-semibold tabular-nums ${placements.plusValue < 0 ? "text-negatif" : "text-positif"}`}
              >
                {placements.plusValue >= 0 ? "+" : ""}
                <Amount value={placements.plusValue} />
                {placements.pourcent !== null && (
                  <span className="ml-1 text-sm font-normal">
                    ({formatPourcent(placements.pourcent, { signe: true })})
                  </span>
                )}
              </div>
            ) : (
              <div className="mt-3 text-sm text-muted-foreground">PRU à renseigner sur les comptes</div>
            )}
            <div className="text-xs text-muted-foreground">
              plus-value latente
              {placements.lignesSansPru > 0 &&
                ` · ${placements.lignesSansPru} ligne${placements.lignesSansPru > 1 ? "s" : ""} sans PRU`}
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <Ligne label={`Dividendes ${placements.annee}`}>
              <Amount value={placements.dividendesAnnee} />
            </Ligne>
            <Ligne label="Part en enveloppe avantagée">{formatPourcent(snapshot.taxAdvantagedShare)}</Ligne>
          </div>
        </Carte>

        <Carte ordre={5} className="xl:col-span-4">
          <Titre>Santé financière</Titre>
          {health.nonCategorisees > 0 && (
            <Link href="/budget#a-categoriser" className="mt-1 block text-xs text-alerte hover:underline">
              {health.nonCategorisees} transaction{health.nonCategorisees > 1 ? "s" : ""} non catégorisée
              {health.nonCategorisees > 1 ? "s" : ""} sur 3 mois : indicateurs sous-estimés
            </Link>
          )}
          {santeVide ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Pas encore assez de transactions catégorisées — catégorise-les depuis{" "}
              <Link href="/budget#a-categoriser" className="underline">
                Budget
              </Link>
              .
            </p>
          ) : (
            <div className="mt-1 divide-y divide-border">
              <div className="py-2.5">
                <Ligne label="Taux d'endettement" title="Mensualités des crédits ÷ revenus moyens des 3 derniers mois">
                  {health.debtRatio === null ? PAS_ASSEZ : <span className="font-semibold">{formatPourcent(health.debtRatio)}</span>}
                </Ligne>
              </div>
              <div className="py-2.5">
                <Ligne
                  label="Épargne de précaution"
                  title="Comptes courants et livrets (réglable sur chaque compte) ÷ dépenses moyennes des 6 derniers mois complets"
                >
                  {health.precaution === null ? (
                    PAS_ASSEZ
                  ) : (
                    <span className="font-semibold">
                      {formatNombre(health.precaution.mois)} mois{" "}
                      <span className="font-normal text-muted-foreground">/ {health.precaution.objectifMois}</span>
                    </span>
                  )}
                </Ligne>
                {health.precaution && (
                  <p className={`mt-1 text-right text-xs ${health.precaution.ecart < 0 ? "text-alerte" : "text-muted-foreground"}`}>
                    {health.precaution.ecart < 0 ? "Il manque " : "Objectif atteint, "}
                    <Amount value={Math.abs(health.precaution.ecart)} />
                    {health.precaution.ecart < 0 ? " pour l'objectif" : " au-dessus"}
                  </p>
                )}
              </div>
              <div className="pt-2.5">
                <Ligne label="Excédent du mois" title="Revenus − dépenses du mois en cours, remboursements déduits">
                  {health.netSavingsThisMonth === null ? (
                    PAS_ASSEZ
                  ) : (
                    <Amount
                      value={health.netSavingsThisMonth}
                      className={`font-semibold ${health.netSavingsThisMonth < 0 ? "text-negatif" : "text-positif"}`}
                    />
                  )}
                </Ligne>
              </div>
            </div>
          )}
        </Carte>

        <Carte ordre={6} className="xl:col-span-8">
          <Titre>Par enveloppe fiscale</Titre>
          <Barres lignes={parEnveloppe} />
        </Carte>

        {/* La répartition par établissement vit sur la page Diversification (parts, seuils, garantie des dépôts). */}
        <Link
          href={`/diversification?vue=${filter}`}
          className="apparition group flex flex-col justify-between rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-colors hover:border-primary/40 xl:col-span-4"
          style={{ "--delai": "420ms" } as CSSProperties}
        >
          <div>
            <Titre>Concentration</Titre>
            <p className="mt-2 text-sm">Par établissement, par pays et par secteur, avec la garantie des dépôts.</p>
          </div>
          <span className="mt-4 text-sm text-primary group-hover:underline">Voir la diversification →</span>
        </Link>
      </div>
    </div>
  );
}
