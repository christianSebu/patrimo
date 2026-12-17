import Link from "next/link";
import { lireVue, optionsVues } from "@/lib/vues";
import { chargerCapaciteEmprunt } from "@/lib/data/capacite-emprunt";
import { capaciteEmprunt, revenusMensuels, PART_LOYERS_DEFAUT, SEUIL_ENDETTEMENT_DEFAUT } from "@/lib/capacite-emprunt";
import { formatDate, formatPourcent } from "@/lib/format";
import { Amount } from "@/components/amount";
import { EnTete, Selecteur, Carte, Titre } from "@/components/mise-en-page";

const champ =
  "w-28 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm tabular-nums transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

type SearchParams = Record<string, string | string[] | undefined>;

// Nombre saisi (virgule acceptée) dans [min, max], sinon la valeur par défaut.
function nombre(valeur: string | string[] | undefined, defaut: number, min: number, max: number): number {
  const n = Number(String(valeur ?? "").replace(",", ".").trim());
  return typeof valeur === "string" && valeur.trim() !== "" && Number.isFinite(n) && n >= min && n <= max ? n : defaut;
}

// Capacité d'emprunt (#57) : estimation indicative, aucune écriture.
export default async function CapaciteEmpruntPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const vue = lireVue(typeof sp.vue === "string" ? sp.vue : undefined, "PERSONNEL");
  const { revenus: r, credits } = await chargerCapaciteEmprunt(vue);

  const partLoyers = nombre(sp.loyers, PART_LOYERS_DEFAUT, 0, 100);
  const revenusCalcules = revenusMensuels(r.total, r.loyers, partLoyers, r.moisAvecDonnees);
  const revenusSaisis = nombre(sp.revenus, NaN, 0, 10_000_000);
  const revenus = Number.isNaN(revenusSaisis) ? revenusCalcules : revenusSaisis;
  const seuil = nombre(sp.seuil, SEUIL_ENDETTEMENT_DEFAUT, 1, 100);
  const annees = nombre(sp.annees, 20, 1, 40);
  const taux = nombre(sp.taux, 3.5, 0, 20);
  const assurance = nombre(sp.assurance, 0.3, 0, 5);
  const exclus = new Set([sp.exclure ?? []].flat());
  const charges = credits.filter((c) => !exclus.has(c.id)).reduce((s, c) => s + c.mensualite, 0);
  const dureeMois = Math.round(annees * 12);
  const c = capaciteEmprunt({ revenus, charges, seuil, dureeMois, taux, tauxAssurance: assurance });
  const simulation = `/credits/simulation?initialAmount=${Math.floor(c.montantEmpruntable)}&durationMonths=${dureeMois}&interestRate=${taux}&insuranceRate=${assurance}`;

  return (
    <div className="space-y-8">
      <EnTete
        etiquette="Nouveau projet"
        titre="Capacité d'emprunt"
        description="Estimation indicative : chaque banque applique ses propres règles (revenus retenus, reste à vivre, apport)."
      >
        <Selecteur
          label="Périmètre"
          options={optionsVues().map((o) => ({ href: `/credits/capacite?vue=${o.valeur}`, label: o.libelle, actif: vue === o.valeur }))}
        />
      </EnTete>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Carte ordre={1} className="border-primary/40">
          <Titre>Montant empruntable</Titre>
          <div className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
            <Amount value={c.montantEmpruntable} />
          </div>
          <div className="text-xs text-muted-foreground">
            sur {annees.toLocaleString("fr-FR")} ans à {formatPourcent(taux)}, assurance {formatPourcent(assurance)}
          </div>
          {c.montantEmpruntable > 0 && (
            <Link href={simulation} className="mt-3 inline-block text-sm underline">
              Simuler ce prêt →
            </Link>
          )}
        </Carte>
        <Carte ordre={2}>
          <Titre>Mensualité disponible</Titre>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
            <Amount value={c.mensualiteDisponible} />
          </div>
          <div className="text-xs text-muted-foreground">
            {formatPourcent(seuil, { decimales: 0 })} des revenus − <Amount value={charges} /> de crédits en cours
          </div>
        </Carte>
        <Carte ordre={3}>
          <Titre>Taux d&apos;endettement actuel</Titre>
          <div className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${c.tauxEndettement !== null && c.tauxEndettement > seuil ? "text-negatif" : ""}`}>
            {c.tauxEndettement === null ? "—" : formatPourcent(c.tauxEndettement)}
          </div>
          <div className="text-xs text-muted-foreground">
            {c.resteAVivre === null ? (
              "Pas de revenus sur les 6 derniers mois : saisis-les ci-dessous."
            ) : (
              <>
                Reste à vivre après le nouveau prêt : <Amount value={c.resteAVivre} /> par mois
              </>
            )}
          </div>
        </Carte>
      </div>

      <form method="GET" className="apparition space-y-5 rounded-card border border-border bg-card p-5 shadow-[var(--shadow-card)]">
        <input type="hidden" name="vue" value={vue} />
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1">
            <span className="block text-xs font-medium">Revenus mensuels (€)</span>
            <input name="revenus" inputMode="decimal" defaultValue={typeof sp.revenus === "string" ? sp.revenus : ""} placeholder={String(revenusCalcules)} className={champ} />
            <span className="block text-xs text-muted-foreground">
              Vide = moyenne des 6 derniers mois (<Amount value={revenusCalcules} />)
            </span>
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium">Loyers retenus (%)</span>
            <input name="loyers" inputMode="decimal" defaultValue={String(partLoyers)} className={champ} />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium">Seuil d&apos;endettement (%)</span>
            <input name="seuil" inputMode="decimal" defaultValue={String(seuil)} className={champ} />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium">Durée (ans)</span>
            <input name="annees" inputMode="decimal" defaultValue={String(annees)} className={champ} />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium">Taux du prêt (%)</span>
            <input name="taux" inputMode="decimal" defaultValue={String(taux)} className={champ} />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium">Assurance (%/an)</span>
            <input name="assurance" inputMode="decimal" defaultValue={String(assurance)} className={champ} />
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium">Crédits en cours (mensualité du mois, assurance comprise, à ta part)</legend>
          {credits.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun crédit en cours sur ce périmètre.</p>
          ) : (
            credits.map((credit) => (
              <label key={credit.id} className="flex items-start justify-between gap-3 text-sm">
                <span className="flex items-start gap-2">
                  <input type="checkbox" name="exclure" value={credit.id} defaultChecked={exclus.has(credit.id)} className="mt-1" />
                  <span>
                    Exclure « {credit.label} »
                    <br />
                    <span className="text-xs text-muted-foreground">
                      se termine le {formatDate(credit.fin)}
                      {credit.part < 1 && ` · ${formatPourcent(credit.part * 100, { decimales: 0 })} à toi`}
                    </span>
                  </span>
                </span>
                <span className="tabular-nums">
                  <Amount value={credit.mensualite} />
                </span>
              </label>
            ))
          )}
        </fieldset>

        <button type="submit" className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
          Recalculer
        </button>
      </form>
    </div>
  );
}
