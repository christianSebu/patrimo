import { lireVue, optionsVues } from "@/lib/vues";
import { getDiversification } from "@/lib/data/diversification";
import type { Constat } from "@/lib/diversification";
import { Amount } from "@/components/amount";
import { EnTete, Selecteur, Carte, Titre } from "@/components/mise-en-page";
import { FormulaireSeuils } from "./seuils";

const pourcent = (p: number | null) => (p === null ? "—" : `${p.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`);

// Constat au-delà du seuil : signalé par un texte, pas seulement par la couleur.
function Signal({ depasse, seuil }: { depasse: boolean; seuil: number }) {
  return depasse ? <span className="text-xs font-medium text-alerte">au-delà de {seuil} %</span> : null;
}

function LigneConstat({ titre, constat, seuil }: { titre: string; constat: Constat | null; seuil: number }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
      <span className="text-sm text-muted-foreground">{titre}</span>
      {constat ? (
        <span className="text-sm">
          {constat.nom} · <Amount value={constat.valeur} /> · <span className="tabular-nums">{pourcent(constat.part)}</span>{" "}
          <Signal depasse={constat.depasse} seuil={seuil} />
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">aucun</span>
      )}
    </div>
  );
}

function Detail({ elements }: { elements: { nom: string; valeur: number }[] }) {
  if (elements.length === 0) return null;
  return (
    <details className="mt-1 text-xs">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Détail</summary>
      <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
        {elements.map((e, i) => (
          <li key={`${e.nom}-${i}`} className="flex justify-between gap-3 px-3 py-1.5">
            <span className="truncate">{e.nom}</span>
            <span className="tabular-nums">
              <Amount value={e.valeur} />
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// Diversification (#48, étape 1) : concentration, part de l'immobilier et des
// actifs non liquides, liquidités face à la garantie des dépôts.
export default async function DiversificationPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const vue = lireVue((await searchParams).vue, "CONSOLIDE");
  const { analyse: a, seuils } = await getDiversification(vue);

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
        <div className="grid gap-6 xl:grid-cols-2">
          <Carte ordre={0}>
            <Titre>Concentration</Titre>
            <p className="mt-1 text-xs text-muted-foreground">
              En part du patrimoine brut (<Amount value={a.total} />), quotes-parts de détention appliquées.
            </p>
            <div className="mt-2 divide-y divide-border">
              <LigneConstat titre="Plus grosse ligne de placement" constat={a.plusGrosseLigne} seuil={seuils.ligne} />
              <LigneConstat titre="Plus gros bien immobilier" constat={a.plusGrosBien} seuil={seuils.bien} />
            </div>
            <h3 className="mt-4 text-xs font-medium text-muted-foreground">Par établissement</h3>
            <ul className="mt-1 divide-y divide-border">
              {a.etablissements.map((e) => (
                <li key={e.nom} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 text-sm">
                  <span>{e.nom}</span>
                  <span>
                    <Amount value={e.valeur} /> · <span className="tabular-nums">{pourcent(e.part)}</span>{" "}
                    <Signal depasse={e.depasse} seuil={seuils.etablissement} />
                  </span>
                </li>
              ))}
            </ul>
          </Carte>

          <Carte ordre={1}>
            <Titre>Immobilier et actifs non liquides</Titre>
            <div className="mt-2 space-y-3">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                  <span className="text-muted-foreground">Immobilier (biens et SCPI)</span>
                  <span>
                    <Amount value={a.immobilier.valeur} /> · <span className="tabular-nums">{pourcent(a.immobilier.part)}</span>{" "}
                    <Signal depasse={a.immobilier.depasse} seuil={seuils.immobilier} />
                  </span>
                </div>
                <Detail elements={a.immobilier.detail} />
              </div>
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
                  <span className="text-muted-foreground">Non liquide (biens, autres actifs, SCPI)</span>
                  <span>
                    <Amount value={a.nonLiquide.valeur} /> · <span className="tabular-nums">{pourcent(a.nonLiquide.part)}</span>{" "}
                    <Signal depasse={a.nonLiquide.depasse} seuil={seuils.nonLiquide} />
                  </span>
                </div>
                <Detail elements={a.nonLiquide.detail} />
              </div>
            </div>
          </Carte>

          <Carte ordre={2} className="xl:col-span-2">
            <Titre>Liquidités et garantie des dépôts</Titre>
            <p className="mt-1 text-xs text-muted-foreground">
              Garantie de 100 000 € par déposant et par banque ; Livret A, LDDS et LEP ont leur propre plafond de 100 000 €.
              Deux marques d&apos;un même établissement peuvent ne compter qu&apos;une fois : à vérifier auprès de ta banque.
              Soldes réels, sans quote-part : une société est un déposant distinct.
            </p>
            {a.depots.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Aucun dépôt bancaire dans cette vue.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th className="py-1.5 pr-3 text-left font-normal">Déposant</th>
                      <th className="py-1.5 pr-3 text-left font-normal">Banque</th>
                      <th className="py-1.5 pr-3 text-right font-normal">Comptes et livrets</th>
                      <th className="py-1.5 pr-3 text-right font-normal">Livrets réglementés</th>
                      <th className="py-1.5 text-left font-normal" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {a.depots.map((d) => (
                      <tr key={`${d.deposant}-${d.etablissement}`}>
                        <td className="py-1.5 pr-3">{d.deposant}</td>
                        <td className="py-1.5 pr-3">{d.etablissement}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">
                          <Amount value={d.ordinaires} />
                        </td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">
                          <Amount value={d.reglementes} />
                        </td>
                        <td className="py-1.5 text-xs font-medium text-alerte">{d.depasse ? "au-delà de 100 000 €" : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>

          <Carte ordre={3} className="xl:col-span-2">
            <details>
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
                Seuils (en % du patrimoine brut)
              </summary>
              <div className="mt-3">
                <FormulaireSeuils seuils={seuils} />
              </div>
            </details>
          </Carte>
        </div>
      )}
    </div>
  );
}
