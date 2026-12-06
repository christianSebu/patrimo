import { EnTete, Selecteur } from "@/components/mise-en-page";
import { HeatmapTradingView } from "@/components/heatmap-tradingview";
import { CartePlacements } from "@/components/carte-placements";
import { carteParEnveloppe, carteParSecteur, type ModeCarte } from "@/lib/carte-placements";
import { lignesPlacements } from "@/lib/data/carte-placements";
import { chargerIndice } from "@/lib/indices-marche";

// Indices de la page. « tradingview » : carte intégrée de TradingView (seuls
// les indices que sa version gratuite a le droit d'afficher) ; « maison » :
// carte dessinée ici à partir de leur service de cours (Euronext, Stoxx, Tokyo).
const INDICES = [
  ["CAC40", "CAC 40", "maison"],
  ["SBF120", "SBF 120", "maison"],
  ["SX5E", "Euro Stoxx 50", "maison"],
  ["SXXP", "Stoxx Europe 600", "maison"],
  ["DAX", "DAX", "tradingview"],
  ["FTSEMIB", "FTSE MIB", "tradingview"],
  ["IBEX35", "IBEX 35", "tradingview"],
  ["SIXSMI", "SMI", "tradingview"],
  ["SPX500", "S&P 500", "tradingview"],
  ["NASDAQ100", "Nasdaq 100", "tradingview"],
  ["DJDJI", "Dow Jones", "tradingview"],
  ["NI225", "Nikkei 225", "maison"],
] as const;

const VUES = { indices: "Indices", crypto: "Cryptos", portefeuille: "Mon portefeuille" } as const;
type Vue = keyof typeof VUES;

// Échelle de couleur : pleine teinte à ±3 % sur une séance, à ±25 % depuis l'achat.
const ECHELLE: Record<ModeCarte, number> = { jour: 3, achat: 25 };

export default async function MarchesPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; indice?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const vue: Vue = sp.vue && sp.vue in VUES ? (sp.vue as Vue) : "indices";
  const [indice, nomIndice, sourceIndice] = INDICES.find(([code]) => code === sp.indice) ?? INDICES[0];
  // Carte maison : une erreur du service de cours s'affiche à la place de la carte.
  const carteIndice =
    vue === "indices" && sourceIndice === "maison"
      ? await chargerIndice(indice).then(
          (societes) => ({ groupes: carteParSecteur(societes), erreur: null }),
          (e: unknown) => ({ groupes: [], erreur: e instanceof Error ? e.message : "Erreur inconnue." })
        )
      : null;
  const mode: ModeCarte = sp.mode === "achat" ? "achat" : "jour";
  const groupes = vue === "portefeuille" ? carteParEnveloppe(await lignesPlacements(), mode) : [];

  return (
    <div className="space-y-6">
      <EnTete
        etiquette="Bourse"
        titre="Marchés"
        description="Taille d'une case = capitalisation (ou valeur de ta ligne) ; couleur = variation."
      >
        <Selecteur
          label="Vue"
          options={Object.entries(VUES).map(([v, label]) => ({ href: `/marches?vue=${v}`, label, actif: vue === v }))}
        />
      </EnTete>

      {vue === "indices" && (
        <>
          <div className="overflow-x-auto">
            <div className="w-max">
              <Selecteur
                label="Indice"
                options={INDICES.map(([code, label]) => ({ href: `/marches?vue=indices&indice=${code}`, label, actif: indice === code }))}
              />
            </div>
          </div>
          {carteIndice ? (
            carteIndice.erreur ? (
              <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive">
                Carte du {nomIndice} indisponible : {carteIndice.erreur}
              </p>
            ) : (
              <CartePlacements groupes={carteIndice.groupes} echelle={3} valeur="capitalisation" libelle={`Carte du ${nomIndice} par secteur`} />
            )
          ) : (
            <div className="h-[calc(100dvh-17rem)] min-h-[480px] overflow-hidden rounded-card border border-border bg-card">
              <HeatmapTradingView marche="actions" indice={indice} />
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Données TradingView, en différé. Regroupées par secteur, taille selon la capitalisation boursière
            {carteIndice ? " ; survole ou touche une case pour le détail." : " ; molette ou pincement pour zoomer."}
          </p>
        </>
      )}

      {vue === "crypto" && (
        <>
          <div className="h-[calc(100dvh-17rem)] min-h-[480px] overflow-hidden rounded-card border border-border bg-card">
            <HeatmapTradingView marche="crypto" />
          </div>
          <p className="text-xs text-muted-foreground">Données TradingView : variation sur 24 h, taille selon la capitalisation.</p>
        </>
      )}

      {vue === "portefeuille" && (
        <>
          <Selecteur
            label="Couleur"
            options={[
              { href: "/marches?vue=portefeuille&mode=jour", label: "Variation du jour", actif: mode === "jour" },
              { href: "/marches?vue=portefeuille&mode=achat", label: "Depuis l'achat", actif: mode === "achat" },
            ]}
          />
          {groupes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune ligne cotée : ajoute des positions dans tes comptes PEA, assurance-vie, compte-titres ou crypto.</p>
          ) : (
            <CartePlacements groupes={groupes} echelle={ECHELLE[mode]} />
          )}
          <p className="text-xs text-muted-foreground">
            {mode === "jour"
              ? "Variation relevée à la mise à jour des cours du matin (dernière séance ; 24 h pour les cryptos). Gris : pas encore relevée."
              : "Plus ou moins-value par rapport à ton prix d'achat moyen. Gris : prix d'achat non renseigné."}
          </p>
        </>
      )}
    </div>
  );
}
