import Link from "next/link";
import { lireVue, optionsVues } from "@/lib/vues";
import { getBudgetOverview, type DetailBudget } from "@/lib/data/budget";
import { Amount } from "@/components/amount";
import { formatDate, formatPourcent } from "@/lib/format";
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
import { mettreDeCoteAction, recategorizeAction } from "@/components/transactions-actions";
import { GroupesACategoriser, ListeTransactions } from "@/components/transactions";
import { listTransactions, listCategoriesFlat, listGroupesACategoriser } from "@/lib/data/transactions";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { EnTete, Selecteur, Carte, Titre } from "@/components/mise-en-page";
import { BudgetFlux } from "@/components/budget-flux";
import { fluxBudget } from "@/lib/flux-budget";
import { Recurrents } from "./recurrents";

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
      {e.pourcent !== null && ` (${formatPourcent(e.pourcent, { signe: true })})`} vs période précédente
    </span>
  );
}

// Contenu d'un groupe (catégorie) : les transactions comptées sur la période.
function Detail({ lignes }: { lignes: DetailBudget[] }) {
  if (lignes.length === 0) return <p className="mt-2 text-xs text-muted-foreground">Aucune transaction sur la période.</p>;
  return (
    <ul className="mt-2 divide-y divide-border rounded-lg border border-border text-xs">
      {lignes.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-1.5">
          <span className="min-w-0 flex-1 truncate">
            <span className="text-muted-foreground">{formatDate(t.date)} · </span>
            {t.libelle}
            <span className="text-muted-foreground">
              {" "}
              · {t.compte}
              {t.enAttente && " · en attente"}
            </span>
          </span>
          <span className={`shrink-0 tabular-nums ${t.montant > 0 ? "text-positif" : ""}`}>
            <Amount value={t.montant} />
          </span>
          <form action={mettreDeCoteAction.bind(null, t.id, true)} className="shrink-0">
            <BoutonEnvoi
              title="Ne plus compter cette transaction dans le budget, la santé financière, les récurrents et la projection"
              className="rounded border border-input px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Mettre de côté
            </BoutonEnvoi>
          </form>
        </li>
      ))}
    </ul>
  );
}

const resumeGroupe = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";

function Chevron() {
  return (
    <span aria-hidden className="mr-1 inline-block text-muted-foreground transition-transform group-open:rotate-90">
      ›
    </span>
  );
}

type Groupe = { categoryId: string; categoryName: string; value: number };

// Revenus ou épargne par catégorie, dépliables comme les dépenses.
function SectionGroupes({
  titre,
  groupes,
  couleur,
  lignes,
  ordre,
  className,
}: {
  titre: string;
  groupes: Groupe[];
  couleur: string;
  lignes: DetailBudget[];
  ordre: number;
  className?: string;
}) {
  if (groupes.length === 0) return null;
  const max = Math.max(...groupes.map((g) => g.value), 1);
  return (
    <Carte ordre={ordre} className={className}>
      <Titre>{titre}</Titre>
      <div className="mt-3 space-y-3">
        {groupes.map((row) => (
          <details key={row.categoryId} className="group">
            <summary className={resumeGroupe}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-muted-foreground">
                  <Chevron />
                  {row.categoryName}
                </span>
                <span className="shrink-0 tabular-nums">
                  <Amount value={row.value} />
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${couleur}`} style={{ width: `${Math.max((row.value / max) * 100, 2)}%` }} />
              </div>
            </summary>
            <Detail lignes={lignes.filter((t) => t.categoryId === row.categoryId)} />
          </details>
        ))}
      </div>
    </Carte>
  );
}

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; mois?: string; periode?: string; recategorized?: string; onglet?: string }>;
}) {
  const sp = await searchParams;
  const FILTERS = optionsVues().map((o) => ({ value: o.valeur, label: o.libelle }));
  const vueEnCours = sp.vue ? `&vue=${encodeURIComponent(sp.vue)}` : "";
  const onglets = (actif: "budget" | "recurrents") => (
    <Selecteur
      label="Sections du budget"
      options={[
        { href: `/budget?onglet=budget${vueEnCours}`, label: "Budget", actif: actif === "budget" },
        { href: `/budget?onglet=recurrents${vueEnCours}`, label: "Récurrents", actif: actif === "recurrents" },
      ]}
    />
  );

  if (sp.onglet === "recurrents") {
    const filtre = lireVue(sp.vue, "PERSONNEL");
    return (
      <div className="space-y-8">
        <EnTete etiquette="Vie courante" titre="Budget">
          <Selecteur
            label="Périmètre"
            options={FILTERS.map((f) => ({ href: `/budget?onglet=recurrents&vue=${f.value}`, label: f.label, actif: filtre === f.value }))}
          />
        </EnTete>
        {onglets("recurrents")}
        <Recurrents filter={filtre} />
      </div>
    );
  }

  const filter = lireVue(sp.vue);
  const typePeriode: TypePeriode = (TYPES_PERIODE as readonly string[]).includes(sp.periode ?? "")
    ? (sp.periode as TypePeriode)
    : "mois";
  const periode = periodeBudget(sp.mois, typePeriode);
  const moisParam = moisVersParam(periode.mois);

  const lien = (changes: { vue?: string; mois?: Date; periode?: TypePeriode }) =>
    `/budget?vue=${changes.vue ?? filter}&mois=${moisVersParam(changes.mois ?? periode.mois)}&periode=${changes.periode ?? typePeriode}`;
  const pas = typePeriode === "annee" ? 12 : 1;

  // Outils communs à tous les comptes (ex-page Transactions) : catégorisation et mises de côté.
  const [overview, groupes, nonCategorisees, misesDeCote, categories] = await Promise.all([
    getBudgetOverview(filter, periode),
    listGroupesACategoriser(),
    listTransactions({ uncategorizedOnly: true }),
    listTransactions({ miseDeCoteOnly: true }),
    listCategoriesFlat(),
  ]);
  const { actuel, precedent, plafonds } = overview;
  const taux = tauxEpargne(actuel);
  const excedent = Math.round((actuel.revenus - actuel.depenses) * 100) / 100;
  const vide = actuel.revenus === 0 && actuel.depenses === 0 && actuel.epargne === 0;
  const flux = fluxBudget(
    overview.details.map((d) => ({ categoryId: d.categoryId, montant: d.montant, type: d.type })),
    categories
  );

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
  // Revenus et épargne par catégorie (un versement d'épargne sort du compte :
  // montants négatifs, total positif comme sur la carte « Épargné et investi »).
  const detailsDe = (type: DetailBudget["type"]) => overview.details.filter((t) => t.type === type);
  const grouper = (type: DetailBudget["type"], signe: 1 | -1): Groupe[] =>
    [
      ...detailsDe(type)
        .reduce(
          (m, t) =>
            m.set(t.categoryId, { categoryId: t.categoryId, categoryName: t.categorie, value: (m.get(t.categoryId)?.value ?? 0) + signe * t.montant }),
          new Map<string, Groupe>()
        )
        .values(),
    ].sort((a, b) => b.value - a.value);
  const totalPlafonds = [...plafonds.values()].reduce((s, v) => s + v, 0);

  const enregistrer = enregistrerPlafondsAction.bind(null, filter, moisParam);
  const copier = copierMoisPrecedentAction.bind(null, filter, moisParam);

  return (
    <div className="space-y-8">
      <EnTete
        etiquette="Vie courante"
        titre="Budget"
        description={
          <>
            Calculé uniquement sur les comptes de la vie courante — {overview.includedAccounts.length} compte
            {overview.includedAccounts.length > 1 ? "s" : ""} pris en compte.
          </>
        }
      >
        <Selecteur
          label="Périmètre"
          options={FILTERS.map((f) => ({ href: lien({ vue: f.value }), label: f.label, actif: filter === f.value }))}
        />
      </EnTete>
      {onglets("budget")}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={lien({ mois: moisDecale(periode.mois, -pas) })}
            aria-label="Période précédente"
            className="rounded-full border border-input px-3 py-1 text-sm transition-colors hover:bg-muted"
          >
            ←
          </Link>
          <span className="min-w-40 text-center text-lg font-semibold capitalize">{libellePeriode}</span>
          <Link
            href={lien({ mois: moisDecale(periode.mois, pas) })}
            aria-label="Période suivante"
            className="rounded-full border border-input px-3 py-1 text-sm transition-colors hover:bg-muted"
          >
            →
          </Link>
        </div>
        <Selecteur
          label="Durée de la période"
          options={TYPES_PERIODE.map((t) => ({ href: lien({ periode: t }), label: PERIODES[t], actif: typePeriode === t }))}
        />
      </div>

      {overview.nonCategorisees.nombre > 0 && (
        <Link
          href="#a-categoriser"
          className="block rounded-lg border border-alerte/40 bg-alerte/10 px-3 py-2 text-sm transition-colors hover:bg-alerte/15"
        >
          {overview.nonCategorisees.nombre} transaction{overview.nonCategorisees.nombre > 1 ? "s" : ""} non catégorisée
          {overview.nonCategorisees.nombre > 1 ? "s" : ""} (<Amount value={overview.nonCategorisees.montant} />) ne{" "}
          {overview.nonCategorisees.nombre > 1 ? "sont" : "est"} pas comptée{overview.nonCategorisees.nombre > 1 ? "s" : ""}{" "}
          sur cette période — les catégoriser →
        </Link>
      )}

      {overview.misesDeCote > 0 && (
        <Link href="#mises-de-cote" className="block text-xs text-muted-foreground hover:text-foreground hover:underline">
          {overview.misesDeCote} transaction{overview.misesDeCote > 1 ? "s" : ""} mise{overview.misesDeCote > 1 ? "s" : ""} de côté sur
          cette période, non comptée{overview.misesDeCote > 1 ? "s" : ""} — les voir ou les réintégrer →
        </Link>
      )}

      {vide ? (
        <p className="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground shadow-[var(--shadow-card)]">
          Aucune transaction catégorisée sur cette période pour les comptes de la vie courante.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          <Carte ordre={0}>
            <Titre>Revenus</Titre>
            <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-positif">
              <Amount value={actuel.revenus} />
            </div>
            {overview.revenuAttendu !== null && (
              <div className="text-xs text-muted-foreground">
                attendu <Amount value={overview.revenuAttendu} />
              </div>
            )}
            <Ecart actuel={actuel.revenus} precedent={precedent.revenus} />
          </Carte>
          <Carte ordre={1}>
            <Titre>Dépenses</Titre>
            <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <Amount value={actuel.depenses} />
            </div>
            {totalPlafonds > 0 && (
              <div className="text-xs text-muted-foreground">
                sur <Amount value={totalPlafonds} /> budgétés
              </div>
            )}
            <Ecart actuel={actuel.depenses} precedent={precedent.depenses} inverse />
          </Carte>
          <Carte
            ordre={2}
            title="Taux d'épargne = versements catégorisés « Épargne » (livrets, PEA, assurance-vie, PER…) ÷ revenus"
          >
            <Titre>Épargné et investi</Titre>
            <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <Amount value={actuel.epargne} />
            </div>
            <div className="text-xs text-muted-foreground">
              taux d&apos;épargne <span className="whitespace-nowrap">{taux.reel === null ? "—" : formatPourcent(taux.reel)} ⓘ</span>
            </div>
            <Ecart actuel={actuel.epargne} precedent={precedent.epargne} />
          </Carte>
          <Carte
            ordre={3}
            title="Excédent de trésorerie = revenus − dépenses (ce qui reste, épargné ou non). Taux d'épargne possible = excédent ÷ revenus"
          >
            <Titre>Excédent de trésorerie</Titre>
            <div className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${excedent < 0 ? "text-negatif" : "text-positif"}`}>
              <Amount value={excedent} />
            </div>
            <div className="text-xs text-muted-foreground">
              taux d&apos;épargne possible <span className="whitespace-nowrap">{taux.possible === null ? "—" : formatPourcent(taux.possible)} ⓘ</span>
            </div>
          </Carte>
        </div>
      )}

      {!vide && flux && (
        <Carte ordre={4}>
          <Titre>D&apos;où vient l&apos;argent, où il va</Titre>
          <div className="mt-3">
            <BudgetFlux flux={flux} />
          </div>
        </Carte>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {lignes.length > 0 && (
        <Carte ordre={4} className="xl:col-span-7">
          <Titre>Dépenses par catégorie</Titre>
          <div className="mt-3 space-y-3">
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
                <details key={row.categoryId} className="group">
                  <summary className={resumeGroupe}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-muted-foreground">
                        <Chevron />
                        {row.categoryName}
                      </span>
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
                  </summary>
                  <Detail lignes={overview.details.filter((t) => t.type === "DEPENSE" && t.categoryId === row.categoryId)} />
                </details>
              );
            })}
          </div>
        </Carte>
        )}
        {/* Revenus et épargne empilés : leur hauteur ne dépend pas de la carte des dépenses. */}
        <div className={`grid gap-6 ${lignes.length > 0 ? "xl:col-span-5" : "xl:col-span-12 xl:grid-cols-2"}`}>
        <SectionGroupes
          titre="Revenus par catégorie"
          groupes={grouper("REVENU", 1)}
          couleur="bg-positif"
          lignes={detailsDe("REVENU")}
          ordre={5}
        />
        <SectionGroupes
          titre="Épargné et investi par catégorie"
          groupes={grouper("EPARGNE", -1)}
          couleur="bg-primary"
          lignes={detailsDe("EPARGNE")}
          ordre={6}
        />
        </div>
      </div>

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

      <section id="a-categoriser" className="scroll-mt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            À catégoriser · {nonCategorisees.length} transaction{nonCategorisees.length > 1 ? "s" : ""}, tous comptes et toutes dates
          </h2>
          <form action={recategorizeAction}>
            <BoutonEnvoi
              className="rounded-full border border-input px-4 py-1.5 text-xs transition-colors hover:bg-muted"
              title="Réapplique les règles actuelles (par défaut + tiennes) aux transactions non catégorisées"
            >
              ↻ Recatégoriser
            </BoutonEnvoi>
          </form>
        </div>
        {sp.recategorized !== undefined && (
          <p className="rounded-2xl border border-border bg-card px-4 py-2 text-sm text-muted-foreground">
            {sp.recategorized === "0"
              ? "Aucune transaction en attente ne correspond aux règles actuelles."
              : `${sp.recategorized} transaction${Number(sp.recategorized) > 1 ? "s" : ""} catégorisée${Number(sp.recategorized) > 1 ? "s" : ""} automatiquement.`}
          </p>
        )}
        {nonCategorisees.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tout est catégorisé.</p>
        ) : (
          <>
            {groupes.length > 0 && (
              <>
                <p className="text-xs text-muted-foreground">
                  Par commerçant : une catégorie choisie ici crée une règle et s&apos;applique à tout le groupe, et aux
                  mois suivants.
                </p>
                <GroupesACategoriser groupes={groupes} categories={categories} />
              </>
            )}
            <details>
              <summary className="cursor-pointer text-sm">Voir les transactions une par une</summary>
              <div className="mt-3">
                <ListeTransactions transactions={nonCategorisees} categories={categories} />
              </div>
            </details>
          </>
        )}
      </section>

      {misesDeCote.length > 0 && (
        <details id="mises-de-cote" className="scroll-mt-6">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
            Mises de côté · {misesDeCote.length} transaction{misesDeCote.length > 1 ? "s" : ""}, hors budget et analyses
          </summary>
          <div className="mt-3">
            <ListeTransactions transactions={misesDeCote} categories={categories} />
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
          <p className="text-xs text-muted-foreground">
            Modifiable dans l&apos;onglet Paramètres de chaque compte (&laquo;&nbsp;Compte de la vie courante&nbsp;&raquo;).
          </p>
        </div>
      </div>
    </div>
  );
}
