import { EnTete, Selecteur } from "@/components/mise-en-page";
import { HeatmapTradingView } from "@/components/heatmap-tradingview";
import { CartePlacements } from "@/components/carte-placements";
import { carteParEnveloppe, type ModeCarte } from "@/lib/carte-placements";
import { lignesPlacements } from "@/lib/data/carte-placements";

// Indices proposés par la carte de TradingView (codes vérifiés le 06/12/2026).
// Pas de FTSE 100 : la version intégrée le remplace toujours par le S&P 500.
const INDICES = [
  ["CAC40", "CAC 40"],
  ["SBF120", "SBF 120"],
  ["SX5E", "Euro Stoxx 50"],
  ["SXXP", "Stoxx Europe 600"],
  ["DAX", "DAX"],
  ["SPX500", "S&P 500"],
  ["NASDAQ100", "Nasdaq 100"],
  ["DJDJI", "Dow Jones"],
  ["NI225", "Nikkei 225"],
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
  const indice = INDICES.find(([code]) => code === sp.indice)?.[0] ?? "CAC40";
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
          <div className="h-[calc(100dvh-17rem)] min-h-[480px] overflow-hidden rounded-card border border-border bg-card">
            <HeatmapTradingView marche="actions" indice={indice} />
          </div>
          <p className="text-xs text-muted-foreground">Données TradingView, en différé. Regroupées par secteur ; molette ou pincement pour zoomer.</p>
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
