import { optionsVues, type Vue } from "@/lib/vues";
import { NON_RENSEIGNE, type Constat, type Diversification, type RepartitionPlacements, type Seuils } from "@/lib/diversification";
import { Amount } from "@/components/amount";
import { EnTete, Selecteur, Carte, Titre } from "@/components/mise-en-page";
import { FormulaireSeuils } from "./seuils";
import { BoutonMiseAJour } from "./bouton-maj";

const pourcent = (p: number | null) => (p === null ? "—" : `${p.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`);

// Part du patrimoine, avec un repère au niveau du seuil. Le dépassement est
// aussi écrit en toutes lettres : la couleur n'est qu'un renfort.
function Jauge({ part, seuil, depasse }: { part: number | null; seuil: number; depasse: boolean }) {
  return (
    <div className="relative mt-2 h-1.5 rounded-full bg-muted" aria-hidden>
      <div
        className={`h-full rounded-full ${depasse ? "bg-alerte" : "bg-primary"}`}
        style={{ width: `${Math.min(Math.max(part ?? 0, 0), 100)}%` }}
      />
      <div className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-foreground/40" style={{ left: `calc(${seuil}% - 1px)` }} />
    </div>
  );
}

function Signal({ depasse, seuil }: { depasse: boolean; seuil: number }) {
  return depasse ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-alerte">
      <span aria-hidden>▲</span> au-delà de {seuil} %
    </span>
  ) : (
    <span className="text-xs text-muted-foreground">seuil {seuil} %</span>
  );
}

function Chiffre({ titre, part, seuil, depasse, sousTitre }: { titre: string; part: number | null; seuil: number; depasse: boolean; sousTitre: React.ReactNode }) {
  return (
    <Carte>
      <Titre>{titre}</Titre>
      <div className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${depasse ? "text-alerte" : ""}`}>{pourcent(part)}</div>
      <Jauge part={part} seuil={seuil} depasse={depasse} />
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{sousTitre}</span>
        <Signal depasse={depasse} seuil={seuil} />
      </div>
    </Carte>
  );
}

function LigneConstat({ titre, constat, seuil }: { titre: string; constat: Constat | null; seuil: number }) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="text-xs text-muted-foreground">{titre}</span>
        {constat && <Signal depasse={constat.depasse} seuil={seuil} />}
      </div>
      {constat ? (
        <>
          <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
            <span className="min-w-0 truncate font-medium">{constat.nom}</span>
            <span className="tabular-nums">
              <Amount value={constat.valeur} /> <span className="text-muted-foreground">· {pourcent(constat.part)}</span>
            </span>
          </div>
          <Jauge part={constat.part} seuil={seuil} depasse={constat.depasse} />
        </>
      ) : (
        <div className="mt-0.5 text-sm text-muted-foreground">Aucun</div>
      )}
    </li>
  );
}

function Detail({ titre, elements }: { titre: string; elements: { nom: string; valeur: number }[] }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
        <span>
          <span aria-hidden className="mr-1 inline-block text-muted-foreground transition-transform group-open:rotate-90">›</span>
          {titre}
        </span>
        <span className="text-xs text-muted-foreground">{elements.length} élément{elements.length > 1 ? "s" : ""}</span>
      </summary>
      <ul className="mb-2 divide-y divide-border rounded-lg border border-border text-xs">
        {elements.map((e, i) => (
          <li key={`${e.nom}-${i}`} className="flex justify-between gap-3 px-3 py-1.5">
            <span className="min-w-0 truncate">{e.nom}</span>
            <span className="tabular-nums">
              <Amount value={e.valeur} />
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// Diversification (#48, étape 1) : chiffres clés, concentration, garantie des dépôts, seuils.
export function VueDiversification({
  a,
  seuils,
  vue,
  placements,
}: {
  a: Diversification;
  seuils: Seuils;
  vue: Vue;
  placements: { repartition: RepartitionPlacements; majLe: Date | null; aCompleter: number };
}) {
  const premier = a.etablissements[0] ?? null;
  const depotsAuDela = a.depots.filter((d) => d.depasse).length;

  return (
    <div className="space-y-6">
      <EnTete
        etiquette="Patrimoine"
        titre="Diversification"
        description="Des constats chiffrés sur la concentration de ton patrimoine, sans conseil d'achat ni de vente."
      />
      <Selecteur
        label="Vue"
        options={optionsVues().map((o) => ({ href: `/diversification?vue=${o.valeur}`, label: o.libelle, actif: o.valeur === vue }))}
      />

      {a.total === 0 ? (
        <p className="rounded-card border border-border bg-card p-4 text-sm text-muted-foreground shadow-[var(--shadow-card)]">
          Aucun actif dans cette vue.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Parts du patrimoine brut (<Amount value={a.total} />), quotes-parts de détention appliquées.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Chiffre titre="Immobilier" part={a.immobilier.part} seuil={seuils.immobilier} depasse={a.immobilier.depasse} sousTitre="biens et SCPI" />
            <Chiffre titre="Non liquide" part={a.nonLiquide.part} seuil={seuils.nonLiquide} depasse={a.nonLiquide.depasse} sousTitre="biens, autres actifs, SCPI" />
            <Chiffre
              titre="Premier établissement"
              part={premier?.part ?? null}
              seuil={seuils.etablissement}
              depasse={premier?.depasse ?? false}
              sousTitre={premier?.nom ?? "aucun"}
            />
            <Carte>
              <Titre>Garantie des dépôts</Titre>
              <div className={`mt-1 text-2xl font-semibold tracking-tight ${depotsAuDela ? "text-alerte" : ""}`}>
                {a.depots.length === 0 ? "—" : depotsAuDela ? `${depotsAuDela} au-delà sur ${a.depots.length}` : "Tout est couvert"}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Plafond de 100 000 € par déposant et par banque
              </p>
            </Carte>
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Carte>
              <Titre>Concentration</Titre>
              <ul className="mt-1 divide-y divide-border">
                <LigneConstat titre="Plus grosse ligne de placement" constat={a.plusGrosseLigne} seuil={seuils.ligne} />
                <LigneConstat titre="Plus gros bien immobilier" constat={a.plusGrosBien} seuil={seuils.bien} />
              </ul>
              <div className="mt-2 border-t border-border pt-1">
                <Detail titre="Immobilier" elements={a.immobilier.detail} />
                <Detail titre="Non liquide" elements={a.nonLiquide.detail} />
              </div>
            </Carte>

            <Carte>
              <Titre>Par établissement</Titre>
              <ul className="mt-1 divide-y divide-border">
                {a.etablissements.map((e) => (
                  <li key={e.nom} className="py-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                      <span className="min-w-0 truncate">{e.nom}</span>
                      <span className="tabular-nums">
                        <Amount value={e.valeur} /> <span className="text-muted-foreground">· {pourcent(e.part)}</span>
                      </span>
                    </div>
                    <Jauge part={e.part} seuil={seuils.etablissement} depasse={e.depasse} />
                  </li>
                ))}
              </ul>
            </Carte>
          </div>

          <CarteRepartition r={placements.repartition} majLe={placements.majLe} aCompleter={placements.aCompleter} />

          <Carte>
            <Titre>Liquidités et garantie des dépôts</Titre>
            <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
              100 000 € par déposant et par banque ; Livret A, LDDS et LEP ont leur propre plafond de 100 000 €. Soldes réels,
              sans quote-part : une société est un déposant distinct. Deux marques d&apos;un même établissement peuvent ne
              compter qu&apos;une fois : à vérifier auprès de ta banque.
            </p>
            {a.depots.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Aucun dépôt bancaire dans cette vue.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 pr-3 text-left font-normal">Déposant</th>
                      <th className="py-2 pr-3 text-left font-normal">Banque</th>
                      <th className="py-2 pr-3 text-right font-normal">Comptes et livrets</th>
                      <th className="py-2 pr-3 text-right font-normal">Livrets réglementés</th>
                      <th className="py-2 text-right font-normal">Garantie</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {a.depots.map((d) => (
                      <tr key={`${d.deposant}-${d.etablissement}`}>
                        <td className="py-2 pr-3">{d.deposant}</td>
                        <td className="py-2 pr-3">{d.etablissement}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          <Amount value={d.ordinaires} />
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          <Amount value={d.reglementes} />
                        </td>
                        <td className="py-2 text-right text-xs">
                          {d.depasse ? (
                            <span className="font-medium text-alerte">
                              <span aria-hidden>▲</span> au-delà
                            </span>
                          ) : (
                            <span className="text-muted-foreground">couvert</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>

          <Carte>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
                Régler les seuils (en % du patrimoine brut)
              </summary>
              <div className="mt-3">
                <FormulaireSeuils seuils={seuils} />
              </div>
            </details>
          </Carte>
        </>
      )}
    </div>
  );
}

type LignePart = { nom: string; valeur: number; part: number | null };

// Une répartition (pays ou secteurs) : barres d'une seule teinte, « Autres… »
// et « Non renseigné » en gris, jamais répartis au prorata.
function ListeParts({ titre, lignes }: { titre: string; lignes: LignePart[] }) {
  const max = Math.max(...lignes.map((l) => l.part ?? 0), 1);
  const ligne = (l: LignePart) => {
    const gris = l.nom === NON_RENSEIGNE || l.nom.startsWith("Autres");
    return (
      <li key={l.nom} className="py-1.5">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className={`min-w-0 truncate ${gris ? "text-muted-foreground" : ""}`}>{l.nom}</span>
          <span className="shrink-0 tabular-nums">
            {pourcent(l.part)} <span className="text-xs text-muted-foreground">· <Amount value={l.valeur} /></span>
          </span>
        </div>
        <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
          <div className={`h-full rounded-full ${gris ? "bg-muted-foreground/40" : "bg-primary"}`} style={{ width: `${((l.part ?? 0) / max) * 100}%` }} />
        </div>
      </li>
    );
  };
  const reels = lignes.filter((l) => l.nom !== NON_RENSEIGNE && !l.nom.startsWith("Autres"));
  const fin = lignes.filter((l) => !reels.includes(l));
  return (
    <div className="min-w-0">
      <h3 className="text-xs font-medium text-muted-foreground">{titre}</h3>
      <ul className="mt-1">{[...reels.slice(0, 10), ...fin].map(ligne)}</ul>
      {reels.length > 10 && (
        <details className="mt-1 text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{reels.length - 10} autres</summary>
          <ul>{reels.slice(10).map(ligne)}</ul>
        </details>
      )}
    </div>
  );
}

export function CarteRepartition({ r, majLe, aCompleter }: { r: RepartitionPlacements; majLe: Date | null; aCompleter: number }) {
  return (
    <Carte>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Titre>Répartition des placements cotés</Titre>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            <Amount value={r.total} /> de placements (ETF, fonds, actions, crypto), en regardant à l&apos;intérieur des ETF et des
            fonds. Données Morningstar via Boursorama
            {majLe ? `, mises à jour au plus tard le ${majLe.toLocaleDateString("fr-FR")}` : ""} ; les 10 premiers pays et
            secteurs de chaque fonds, le reste dans « Autres ».
          </p>
        </div>
        <BoutonMiseAJour />
      </div>
      {aCompleter > 0 && (
        <p className="mt-3 text-sm text-alerte">
          {aCompleter} ligne{aCompleter > 1 ? "s" : ""} sans composition encore lue : clique sur « Mettre à jour ».
        </p>
      )}
      {r.total === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Aucun placement coté dans cette vue.</p>
      ) : (
        <>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <ListeParts titre="Pays" lignes={r.pays} />
            <ListeParts titre="Secteurs" lignes={r.secteurs} />
          </div>
          {r.nonRenseignes.length > 0 && (
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Lignes « non renseigné » ({r.nonRenseignes.length})
              </summary>
              <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
                {r.nonRenseignes.map((l, i) => (
                  <li key={`${l.nom}-${i}`} className="flex justify-between gap-3 px-3 py-1.5">
                    <span className="min-w-0 truncate">{l.nom}</span>
                    <Amount value={l.valeur} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Carte>
  );
}
