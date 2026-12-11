import Link from "next/link";
import { lireVue, optionsVues } from "@/lib/vues";
import { prisma } from "@/lib/db";
import { getNetWorthSnapshot, resolveOwnerIds } from "@/lib/data/dashboard";
import { getBudgetOverview } from "@/lib/data/budget";
import { periodeBudget, tauxEpargne } from "@/lib/budget-calcul";
import { resumeCredit } from "@/lib/rapport";
import { formatDate, formatPourcent } from "@/lib/format";
import { Amount } from "@/components/amount";
import { EnTete, Selecteur, Carte, Titre } from "@/components/mise-en-page";
import { BoutonImprimer } from "./bouton-imprimer";
import { OngletsTableauDeBord } from "../tableau-de-bord/onglets";
import { getFraisBancaires } from "@/lib/data/frais-bancaires";

function Ligne({ label, children, fort }: { label: string; children: React.ReactNode; fort?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 text-sm ${fort ? "font-semibold" : ""}`}>
      <span className={fort ? "" : "text-muted-foreground"}>{label}</span>
      <span className="shrink-0 text-right tabular-nums">{children}</span>
    </div>
  );
}

// Rapport annuel (issue #38) : bilan d'une année, à imprimer ou garder en PDF.
// Mêmes calculs que les pages Budget (vue Année) et Tableau de bord, pour des
// chiffres identiques sur la même période.
export default async function RapportPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string; annee?: string }>;
}) {
  const sp = await searchParams;
  const filter = lireVue(sp.vue, "CONSOLIDE");
  const FILTERS = optionsVues().map((o) => ({ value: o.valeur, label: o.libelle }));
  const maintenant = new Date();
  const anneeCourante = maintenant.getUTCFullYear();
  const anneeDemandee = Number(sp.annee);
  const annee = Number.isInteger(anneeDemandee) && anneeDemandee >= 2000 && anneeDemandee <= anneeCourante ? anneeDemandee : anneeCourante;
  const enCours = annee === anneeCourante;

  const debut = new Date(Date.UTC(annee, 0, 1));
  const fin = enCours ? maintenant : new Date(Date.UTC(annee, 11, 31));
  const periode = periodeBudget(`${annee}-01`, "annee");
  const ownerIds = await resolveOwnerIds(filter);

  const [patrimoineDebut, patrimoineFin, budget, credits, frais] = await Promise.all([
    getNetWorthSnapshot(filter, debut),
    getNetWorthSnapshot(filter, fin),
    getBudgetOverview(filter, periode),
    prisma.loan.findMany({
      where: ownerIds ? { ownerId: { in: ownerIds } } : {},
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        label: true,
        startDate: true,
        initialAmount: true,
        schedules: { select: { dueDate: true, interestPart: true, insurancePart: true, remainingAfter: true } },
      },
    }),
    getFraisBancaires(filter, annee),
  ]);

  const { actuel } = budget;
  const taux = tauxEpargne(actuel);
  const excedent = Math.round((actuel.revenus - actuel.depenses) * 100) / 100;
  const evolution = patrimoineFin.netWorth - patrimoineDebut.netWorth;
  const resumes = credits
    .map((c) => ({
      id: c.id,
      label: c.label,
      ...resumeCredit(
        {
          startDate: c.startDate,
          initialAmount: Number(c.initialAmount),
          schedules: c.schedules.map((s) => ({
            dueDate: s.dueDate,
            interestPart: Number(s.interestPart),
            insurancePart: Number(s.insurancePart),
            remainingAfter: Number(s.remainingAfter),
          })),
        },
        debut,
        fin
      ),
    }))
    .filter((c) => c.resteDebut > 0 || c.resteFin > 0 || c.interets > 0);
  const totalInterets = resumes.reduce((s, c) => s + c.interets, 0);
  const totalAssurance = resumes.reduce((s, c) => s + c.assurance, 0);
  const vue = FILTERS.find((f) => f.value === filter)!.label;
  const lien = (changes: { vue?: string; annee?: number }) => `/rapport?vue=${changes.vue ?? filter}&annee=${changes.annee ?? annee}`;

  return (
    <div className="space-y-6">
      <EnTete
        etiquette={`Rapport annuel · ${vue}`}
        titre={`Bilan ${annee}`}
        description={
          enCours
            ? `Année en cours : du 1er janvier au ${formatDate(maintenant)}.`
            : `Du 1er janvier au 31 décembre ${annee}.`
        }
      >
        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <Selecteur
            label="Périmètre"
            options={FILTERS.map((f) => ({ href: lien({ vue: f.value }), label: f.label, actif: filter === f.value }))}
          />
          <BoutonImprimer />
        </div>
      </EnTete>
      <OngletsTableauDeBord actif="rapport" vue={filter} />

      <div className="flex items-center gap-2 print:hidden">
        <Link href={lien({ annee: annee - 1 })} aria-label="Année précédente" className="rounded-full border border-input px-3 py-1 text-sm transition-colors hover:bg-muted">
          ←
        </Link>
        <span className="min-w-16 text-center text-lg font-semibold">{annee}</span>
        {!enCours && (
          <Link href={lien({ annee: annee + 1 })} aria-label="Année suivante" className="rounded-full border border-input px-3 py-1 text-sm transition-colors hover:bg-muted">
            →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 print:block print:space-y-4">
        <Carte ordre={0} className="break-inside-avoid">
          <Titre>Patrimoine net</Titre>
          <div className="mt-2 divide-y divide-border">
            <Ligne label="Au 1er janvier">
              <Amount value={patrimoineDebut.netWorth} />
            </Ligne>
            <Ligne label={enCours ? `Au ${formatDate(maintenant)}` : "Au 31 décembre"}>
              <Amount value={patrimoineFin.netWorth} />
            </Ligne>
            <Ligne label="Évolution" fort>
              <span className={evolution < 0 ? "text-negatif" : "text-positif"}>
                {evolution >= 0 ? "+" : ""}
                <Amount value={evolution} />
              </span>
            </Ligne>
          </div>
          <div className="mt-3 divide-y divide-border">
            <Ligne label="Patrimoine brut en fin de période">
              <Amount value={patrimoineFin.grossWorth} />
            </Ligne>
            <Ligne label="Crédits restant dus en fin de période">
              <Amount value={patrimoineFin.liabilities} />
            </Ligne>
          </div>
        </Carte>

        <Carte ordre={1} className="break-inside-avoid">
          <Titre>Revenus, dépenses et épargne</Titre>
          <div className="mt-2 divide-y divide-border">
            <Ligne label="Revenus">
              <Amount value={actuel.revenus} />
            </Ligne>
            <Ligne label="Dépenses">
              <Amount value={actuel.depenses} />
            </Ligne>
            <Ligne label="Excédent de trésorerie" fort>
              <span className={excedent < 0 ? "text-negatif" : "text-positif"}>
                <Amount value={excedent} />
              </span>
            </Ligne>
            <Ligne label="Épargné et investi">
              <Amount value={actuel.epargne} />
            </Ligne>
            <Ligne label="Taux d'épargne">{taux.reel === null ? "—" : formatPourcent(taux.reel)}</Ligne>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Comptes de la vie courante uniquement, virements entre tes comptes et transactions mises de côté exclus — comme la
            page Budget en vue Année.
            {budget.nonCategorisees.nombre > 0 &&
              ` ${budget.nonCategorisees.nombre} transaction${budget.nonCategorisees.nombre > 1 ? "s" : ""} non catégorisée${budget.nonCategorisees.nombre > 1 ? "s" : ""} ne ${budget.nonCategorisees.nombre > 1 ? "sont" : "est"} pas comptée${budget.nonCategorisees.nombre > 1 ? "s" : ""}.`}
          </p>
        </Carte>

        <Carte ordre={2} className="break-inside-avoid">
          <Titre>Dépenses par catégorie</Titre>
          {actuel.parCategorie.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Aucune dépense catégorisée sur l&apos;année.</p>
          ) : (
            <div className="mt-2 divide-y divide-border">
              {actuel.parCategorie.map((c) => (
                <Ligne key={c.categoryId} label={c.categoryName}>
                  <Amount value={c.value} />
                  <span className="ml-2 inline-block w-12 text-xs text-muted-foreground">
                    {actuel.depenses > 0 ? `${Math.round((c.value / actuel.depenses) * 100)} %` : ""}
                  </span>
                </Ligne>
              ))}
            </div>
          )}
        </Carte>

        <Carte ordre={3} className="break-inside-avoid">
          <Titre>Crédits</Titre>
          <p className="mt-1 text-xs text-muted-foreground">« Dû » : capital restant dû au début et à la fin de la période.</p>
          {resumes.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Aucun crédit en cours sur l&apos;année.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[26rem] whitespace-nowrap text-sm tabular-nums">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="py-1.5 text-left font-medium">Crédit</th>
                    <th className="py-1.5 pl-3 text-right font-medium">Dû début</th>
                    <th className="py-1.5 pl-3 text-right font-medium">Dû fin</th>
                    <th className="py-1.5 pl-3 text-right font-medium">Intérêts</th>
                    <th className="py-1.5 pl-3 text-right font-medium">Assurance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {resumes.map((c) => (
                    <tr key={c.id}>
                      <td className="max-w-48 truncate py-1.5" title={c.label}>{c.label}</td>
                      <td className="py-1.5 pl-3 text-right">
                        <Amount value={c.resteDebut} />
                      </td>
                      <td className="py-1.5 pl-3 text-right">
                        <Amount value={c.resteFin} />
                      </td>
                      <td className="py-1.5 pl-3 text-right">
                        <Amount value={c.interets} />
                      </td>
                      <td className="py-1.5 pl-3 text-right">
                        <Amount value={c.assurance} />
                      </td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td className="py-1.5">Total</td>
                    <td colSpan={2} />
                    <td className="py-1.5 pl-3 text-right">
                      <Amount value={totalInterets} />
                    </td>
                    <td className="py-1.5 pl-3 text-right">
                      <Amount value={totalAssurance} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Intérêts et assurance des échéances tombées sur la période, d&apos;après l&apos;échéancier de chaque crédit.
          </p>
        </Carte>

        <Carte ordre={4} className="break-inside-avoid">
          <Titre>Frais bancaires</Titre>
          {frais.resume.total === 0 && frais.resume.precedent === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Aucun frais bancaire catégorisé sur {annee} ni {annee - 1}.</p>
          ) : (
            <>
              <Ligne label={`Total ${annee}`} fort>
                <Amount value={frais.resume.total} />
              </Ligne>
              <Ligne label={`Rappel ${annee - 1}`}>
                <Amount value={frais.resume.precedent} />
              </Ligne>
              {frais.resume.parEtablissement.length > 0 && <h3 className="mt-3 text-xs font-medium text-muted-foreground">Par banque</h3>}
              {frais.resume.parEtablissement.map((l) => (
                <Ligne key={l.nom} label={l.nom}>
                  <Amount value={l.valeur} />
                </Ligne>
              ))}
              {frais.resume.parType.length > 0 && <h3 className="mt-3 text-xs font-medium text-muted-foreground">Par type</h3>}
              {frais.resume.parType.map((l) => (
                <Ligne key={l.nom} label={l.nom}>
                  <Amount value={l.valeur} />
                </Ligne>
              ))}
            </>
          )}
          {frais.gestion.length > 0 && (
            <>
              <h3 className="mt-3 text-xs font-medium text-muted-foreground">Pour mémoire : frais de gestion des contrats (estimés sur un an)</h3>
              {frais.gestion.map((c) => (
                <Ligne key={c.nom} label={`${c.nom} · ${formatPourcent(c.taux)}`}>
                  <Amount value={c.valeur} />
                </Ligne>
              ))}
            </>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Opérations de la catégorie « Frais bancaires », remboursements déduits. Frais de gestion : pourcentage annuel du
            contrat × sa valeur actuelle, déjà prélevés dans la valeur.
          </p>
        </Carte>
      </div>
    </div>
  );
}
