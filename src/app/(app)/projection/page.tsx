import Link from "next/link";
import { getDonneesProjection } from "@/lib/data/projection";
import type { OwnerFilter } from "@/lib/data/dashboard";
import { projeter, coutFrais, SCENARIOS } from "@/lib/projection";
import { Amount } from "@/components/amount";
import { ProjectionChart } from "@/components/projection-chart";

const FILTERS: { value: OwnerFilter; label: string }[] = [
  { value: "CONSOLIDE", label: "Consolidé" },
  { value: "PERSONNEL", label: "Personnel" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
];

const champ =
  "w-28 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm tabular-nums transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export default async function ProjectionPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; annees?: string; epargne?: string }>;
}) {
  const sp = await searchParams;
  const filter: OwnerFilter = (["PERSONNEL", "PROFESSIONNEL", "CONSOLIDE"] as OwnerFilter[]).includes(sp.vue as OwnerFilter)
    ? (sp.vue as OwnerFilter)
    : "PERSONNEL";
  const annees = sp.annees === "10" ? 10 : 20;
  const donnees = await getDonneesProjection(filter, annees);
  const epargneSaisie = Number(String(sp.epargne ?? "").replace(",", "."));
  const epargne = sp.epargne && Number.isFinite(epargneSaisie) && epargneSaisie >= 0 ? epargneSaisie : donnees.epargneParDefaut;

  const scenarios = SCENARIOS.map((s) => ({
    ...s,
    points: projeter(
      donnees.depart,
      { annees, epargneMensuelle: epargne, rendementPlacements: s.rendementPlacements, fraisPlacements: donnees.fraisMoyens, rendementImmobilier: s.rendementImmobilier },
      donnees.dettes
    ),
  }));
  const anneeCourante = new Date().getFullYear();
  const courbe = scenarios[0].points.map((p, i) => ({
    annee: String(anneeCourante + p.annee),
    prudent: scenarios[0].points[i].net,
    median: scenarios[1].points[i].net,
    optimiste: scenarios[2].points[i].net,
  }));
  const jalons = [5, 10, 15, 20].filter((a) => a <= annees);
  const median = scenarios[1].points;
  const contratsSansFrais = donnees.contrats.filter((c) => c.fraisPct === null);
  const pct = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Projection du patrimoine</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Une estimation, pas une prévision : trois scénarios de rendement, ton épargne mensuelle et le remboursement
            réel de tes crédits.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm shadow-[var(--shadow-card)]">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={`/projection?vue=${f.value}&annees=${annees}`}
              className={`rounded px-2.5 py-1 transition-colors ${
                filter === f.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <form method="GET" className="flex flex-wrap items-end gap-4 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <input type="hidden" name="vue" value={filter} />
        <label className="space-y-1">
          <span className="block text-xs font-medium">Épargne mensuelle (€)</span>
          <input name="epargne" inputMode="decimal" defaultValue={String(epargne)} className={champ} />
          <span className="block text-xs text-muted-foreground">
            Par défaut : excédent moyen des 3 derniers mois (<Amount value={donnees.epargneParDefaut} />)
          </span>
        </label>
        <label className="space-y-1">
          <span className="block text-xs font-medium">Horizon</span>
          <select name="annees" defaultValue={String(annees)} className={champ}>
            <option value="10">10 ans</option>
            <option value="20">20 ans</option>
          </select>
        </label>
        <button type="submit" className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
          Recalculer
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {scenarios.map((s) => {
          const fin = s.points[s.points.length - 1];
          return (
            <div key={s.cle} className="rounded-card border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="text-xs text-muted-foreground">
                {s.libelle} · dans {annees} ans ({anneeCourante + annees})
              </div>
              <div className="text-xl font-semibold tabular-nums">
                <Amount value={fin.net} />
              </div>
              <div className="text-xs text-muted-foreground">
                placements {s.rendementPlacements} %/an
                {donnees.fraisMoyens > 0 && ` − ${pct(donnees.fraisMoyens)} de frais`}, immobilier {s.rendementImmobilier} %/an
              </div>
            </div>
          );
        })}
      </div>

      <ProjectionChart data={courbe} />

      <div className="overflow-x-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="px-4 py-2 text-left font-medium">Scénario médian</th>
              <th className="px-4 py-2 text-right font-medium">Aujourd&apos;hui</th>
              {jalons.map((a) => (
                <th key={a} className="px-4 py-2 text-right font-medium">
                  {anneeCourante + a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {(
              [
                ["Placements", "placements"],
                ["Liquidités", "liquidites"],
                ["Immobilier", "immobilier"],
                ["Crédits restants", "dettes"],
                ["Patrimoine net", "net"],
              ] as const
            ).map(([libelle, cle]) => (
              <tr key={cle} className={cle === "net" ? "font-semibold" : ""}>
                <td className="px-4 py-2 text-muted-foreground">{libelle}</td>
                {[0, ...jalons].map((a) => (
                  <td key={a} className="px-4 py-2 text-right">
                    {cle === "dettes" && median[a][cle] > 0 ? "−" : ""}
                    <Amount value={median[a][cle]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Frais des placements</h2>
        {donnees.contrats.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun contrat de placement dans cette vue.</p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-4 py-2 text-left font-medium">Contrat</th>
                  <th className="px-4 py-2 text-right font-medium" title="Frais de gestion du contrat, saisis sur sa fiche">Contrat</th>
                  <th className="px-4 py-2 text-right font-medium" title="Frais courants des fonds et ETF, lus sur Boursorama (moyenne pondérée)">Fonds</th>
                  <th className="px-4 py-2 text-right font-medium">Coût / an</th>
                  <th className="px-4 py-2 text-right font-medium">Manque à gagner 10 ans</th>
                  <th className="px-4 py-2 text-right font-medium">20 ans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {donnees.contrats.map((c) => {
                  const total = (c.fraisPct ?? 0) + (c.fraisFondsPct ?? 0);
                  const dix = coutFrais(c.valeur, total, 5, 10);
                  const vingt = coutFrais(c.valeur, total, 5, 20);
                  return (
                    <tr key={c.id}>
                      <td className="px-4 py-2">
                        <Link href={`/comptes/${c.id}`} className="hover:underline">
                          {c.label}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-right">{pct(c.fraisPct)}</td>
                      <td className="px-4 py-2 text-right">{pct(c.fraisFondsPct)}</td>
                      <td className="px-4 py-2 text-right">
                        <Amount value={dix.annuel} />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Amount value={dix.cumule} />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Amount value={vingt.cumule} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Les frais des fonds sont déjà inclus dans leurs cours (et donc dans tes plus-values) ; ceux du contrat sont prélevés
          en plus. La projection retire les deux du rendement ({pct(donnees.fraisMoyens)} en moyenne sur tes placements).
        </p>
        {contratsSansFrais.length > 0 && (
          <p className="text-xs text-alerte">
            Frais du contrat non renseignés pour {contratsSansFrais.map((c) => c.label).join(", ")} — à saisir sur la fiche
            de chaque contrat (0 s&apos;il n&apos;en prélève pas).
          </p>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Hypothèses : rendement appliqué au capital de début d&apos;année, épargne ajoutée aux placements en fin d&apos;année,
        liquidités constantes, crédits remboursés selon leurs échéanciers, sans inflation ni impôts. Le coût des frais est
        calculé à 5 %/an de rendement, sans nouveau versement.
      </p>
    </div>
  );
}
