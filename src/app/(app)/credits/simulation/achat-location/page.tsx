import { prisma } from "@/lib/db";
import { anneeRentable, comparerAchatLocation, tauxEndettement, type EntreeAchatLocation } from "@/lib/loans/achat-location";
import { Amount } from "@/components/amount";
import { EnTete } from "@/components/mise-en-page";

type SearchParams = Record<string, string | undefined>;

const CHAMP =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const nombre = (v: string | undefined, defaut: number) => {
  const n = Number((v ?? "").replace(",", ".").replace(/\s/g, ""));
  return v != null && v.trim() !== "" && Number.isFinite(n) ? n : defaut;
};

function Champ({ nom, label, valeur, requis }: { nom: string; label: string; valeur?: string | number; requis?: boolean }) {
  return (
    <label className="space-y-1 text-sm">
      <span className="block">{label}</span>
      <input name={nom} type="text" inputMode="decimal" required={requis} defaultValue={valeur} className={CHAMP} />
    </label>
  );
}

// Simulateur « acheter ou louer » sa résidence principale (#44).
export default async function AchatLocationPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  // Crédits personnels en cours, proposés pour le taux d'endettement (modifiable).
  const credits = await prisma.loan.findMany({
    where: { owner: { type: "PERSONNEL" }, endDate: { gt: new Date() } },
    select: { monthlyPayment: true },
  });
  const creditsEnCours = Math.round(credits.reduce((s, c) => s + Number(c.monthlyPayment), 0));

  const prixScenarios = [nombre(sp.p1, 0), nombre(sp.p2, 1), nombre(sp.p3, 2)];
  const entree: Omit<EntreeAchatLocation, "hausseprix"> = {
    prix: nombre(sp.prix, NaN),
    apport: nombre(sp.apport, 0),
    frais: nombre(sp.frais, 0),
    taux: nombre(sp.taux, NaN),
    dureeMois: Math.round(nombre(sp.duree, NaN) * 12),
    assurance: nombre(sp.assurance, 0),
    loyer: nombre(sp.loyer, NaN),
    chargesProprietaire: nombre(sp.charges, 0),
    rendementEpargne: nombre(sp.epargne, 4),
    hausseLoyers: nombre(sp.hausseLoyers, 1.5),
    fraisRevente: nombre(sp.revente, 5),
  };
  const calculable =
    entree.prix > 0 && entree.taux >= 0 && entree.dureeMois > 0 && entree.loyer >= 0 && entree.apport >= 0;
  const dureeAnnees = Math.ceil(entree.dureeMois / 12);
  const horizon = Math.max(10, dureeAnnees);
  const scenarios = calculable
    ? prixScenarios.map((p) => {
        const lignes = comparerAchatLocation({ ...entree, hausseprix: p }, horizon);
        return { p, lignes, rentable: anneeRentable(lignes, dureeAnnees) };
      })
    : [];
  const mensualite = scenarios[0]?.lignes[0]?.mensualite ?? 0;
  const autresCredits = nombre(sp.autresCredits, creditsEnCours);
  const endettement = calculable ? tauxEndettement(mensualite, autresCredits, nombre(sp.revenus, 0)) : null;
  const pourcent = (p: number) => `${p > 0 ? "+" : ""}${p.toLocaleString("fr-FR")} %/an`;

  return (
    <div className="max-w-3xl space-y-6">
      <EnTete
        etiquette="Simulation"
        titre="Acheter ou louer"
        description="Acheter sa résidence principale ou rester locataire et placer la différence. Estimation, pas un conseil."
      />

      <form method="GET" className="space-y-5">
        <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-medium text-muted-foreground">Achat</legend>
          <Champ nom="prix" label="Prix (€)" valeur={sp.prix} requis />
          <Champ nom="apport" label="Apport (€)" valeur={sp.apport ?? "0"} />
          <Champ nom="frais" label="Frais : notaire, garantie, dossier (€)" valeur={sp.frais ?? "0"} />
          <Champ nom="taux" label="Taux (%)" valeur={sp.taux} requis />
          <Champ nom="duree" label="Durée (années)" valeur={sp.duree ?? "25"} requis />
          <Champ nom="assurance" label="Assurance (%)" valeur={sp.assurance ?? "0.3"} />
          <Champ nom="charges" label="Charges du propriétaire par an (€)" valeur={sp.charges ?? "0"} />
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-medium text-muted-foreground">Location et budget</legend>
          <Champ nom="loyer" label="Loyer d'un logement équivalent (€/mois)" valeur={sp.loyer} requis />
          <Champ nom="revenus" label="Revenus nets (€/mois)" valeur={sp.revenus} />
          <Champ nom="autresCredits" label="Crédits en cours (€/mois)" valeur={sp.autresCredits ?? creditsEnCours} />
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-medium text-muted-foreground">Hypothèses</legend>
          <Champ nom="p1" label="Prix, scénario 1 (%/an)" valeur={sp.p1 ?? "0"} />
          <Champ nom="p2" label="Prix, scénario 2 (%/an)" valeur={sp.p2 ?? "1"} />
          <Champ nom="p3" label="Prix, scénario 3 (%/an)" valeur={sp.p3 ?? "2"} />
          <Champ nom="epargne" label="Rendement de l'épargne (%/an)" valeur={sp.epargne ?? "4"} />
          <Champ nom="hausseLoyers" label="Hausse loyers et charges (%/an)" valeur={sp.hausseLoyers ?? "1.5"} />
          <Champ nom="revente" label="Frais de revente (%)" valeur={sp.revente ?? "5"} />
        </fieldset>
        <button
          type="submit"
          className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Comparer
        </button>
      </form>

      {calculable && (
        <div className="apparition space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-card border border-border bg-card p-4 text-sm shadow-[var(--shadow-card)]">
              <p className="text-muted-foreground">Mensualité, assurance comprise</p>
              <p className="text-lg font-medium tabular-nums"><Amount value={mensualite} /></p>
            </div>
            <div className="rounded-card border border-border bg-card p-4 text-sm shadow-[var(--shadow-card)]">
              <p className="text-muted-foreground">Taux d&apos;endettement</p>
              {endettement == null ? (
                <p className="text-muted-foreground">Saisissez vos revenus.</p>
              ) : (
                <p className={`text-lg font-medium tabular-nums ${endettement > 35 ? "text-negatif" : ""}`}>
                  {endettement.toLocaleString("fr-FR")} %{endettement > 35 && " — au-delà de 35 %"}
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-1 text-sm">
            {scenarios.map((s) => (
              <li key={s.p}>
                Prix {pourcent(s.p)} :{" "}
                <span className="font-medium">
                  {s.rentable ? `acheter devient gagnant à partir de l'année ${s.rentable}` : "pas avant la fin du prêt"}
                </span>
              </li>
            ))}
          </ul>

          <div className="overflow-x-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
            <table className="w-full text-sm">
              <caption className="px-3 pt-3 text-left text-xs text-muted-foreground">
                Écart acheter − louer (positif : acheter est gagnant)
              </caption>
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Au bout de</th>
                  {scenarios.map((s) => (
                    <th key={s.p} className="px-3 py-2 text-right">Prix {pourcent(s.p)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[3, 5, 10].map((annee) => (
                  <tr key={annee}>
                    <td className="px-3 py-2 text-muted-foreground">{annee} ans</td>
                    {scenarios.map((s) => {
                      const ecart = s.lignes[annee - 1].ecart;
                      return (
                        <td key={s.p} className={`px-3 py-2 text-right tabular-nums ${ecart > 0 ? "text-positif" : "text-negatif"}`}>
                          <Amount value={ecart} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-muted-foreground">
            Estimation, pas un conseil. Hors impôts sur les placements et hors plus-value immobilière. Acheter : valeur
            du bien moins frais de revente et capital restant dû. Louer : apport placé, plus chaque mois la différence
            entre le coût du propriétaire et le loyer, placée au rendement de l&apos;épargne.
          </p>
        </div>
      )}
    </div>
  );
}
