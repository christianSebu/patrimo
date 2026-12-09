import { prisma } from "@/lib/db";
import { chargerParts } from "@/lib/data/participations";
import { getNetWorthSnapshot, loanRemainingAt, resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";
import { getBudgetOverview } from "@/lib/data/budget";
import { categoryForAccountType } from "@/lib/account-labels";
import { debutDuMois, moisDecale, moisVersParam, periodeBudget } from "@/lib/budget-calcul";
import { fraisPonderes, type Depart } from "@/lib/projection";

// fraisPct : frais du contrat saisis à la main ; fraisFondsPct : frais des
// supports lus sur Boursorama, moyenne des lignes pondérée par leur valeur.
export type Contrat = { id: string; label: string; valeur: number; fraisPct: number | null; fraisFondsPct: number | null };

export type DonneesProjection = {
  depart: Depart;
  dettes: number[]; // CRD aujourd'hui (0) puis à chaque anniversaire, d'après les échéanciers
  epargneParDefaut: number; // excédent mensuel moyen des 3 derniers mois complets
  contrats: Contrat[]; // comptes d'investissement (frais, #34)
  fraisMoyens: number; // % total (contrat + fonds) pondéré sur l'ensemble des placements
};

// Point de départ de la projection (#32) : patrimoine actuel par grande
// famille, dettes futures issues des vrais échéanciers, épargne observée.
export async function getDonneesProjection(filter: OwnerFilter, annees: number): Promise<DonneesProjection> {
  const ownerIds = await resolveOwnerIds(filter);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};
  const moisPrecedent = moisDecale(debutDuMois(new Date()), -1);

  const [snapshot, loans, comptes, budget, autresActifs, parts] = await Promise.all([
    getNetWorthSnapshot(filter),
    prisma.loan.findMany({ where: ownerWhere, select: { ownerId: true, startDate: true, initialAmount: true, schedules: { select: { dueDate: true, remainingAfter: true } } } }),
    prisma.account.findMany({
      where: { ...ownerWhere, isActive: true },
      select: {
        id: true, ownerId: true, label: true, accountType: true, currentBalance: true, fraisGestion: true,
        holdings: { where: { isin: { not: null } }, select: { totalValue: true, fraisCourants: true } },
        balanceSnapshots: { where: { valuationDate: { lte: new Date() } }, orderBy: { valuationDate: "desc" }, take: 1, select: { balance: true } },
      },
    }),
    getBudgetOverview(filter, periodeBudget(moisVersParam(moisPrecedent), "3mois")),
    prisma.otherAsset.findMany({
      where: { ...ownerWhere, isActive: true },
      select: { ownerId: true, valuations: { orderBy: { valuationDate: "desc" }, take: 1, select: { value: true } } },
    }),
    chargerParts(),
  ]);
  // Part réelle de l'utilisateur dans le détenteur (participations), 1 pour le Personnel.
  const part = (ownerId: string) => parts.get(ownerId) ?? 1;

  // Valeur de chaque compte = son dernier point (comme le patrimoine du tableau
  // de bord) : l'année 0 de la projection retombe sur le patrimoine actuel. Les
  // lignes (holdings) des comptes bancaires ne sont pas fiables pour ça.
  const valeurCompte = (c: (typeof comptes)[number]) => Number(c.balanceSnapshots[0]?.balance ?? 0) * part(c.ownerId);
  const estPlacement = (c: (typeof comptes)[number]) =>
    ["INVESTISSEMENTS", "CRYPTOMONNAIES"].includes(categoryForAccountType(c.accountType));
  const placements = comptes.filter(estPlacement).reduce((s, c) => s + valeurCompte(c), 0);
  const liquidites = comptes.filter((c) => !estPlacement(c)).reduce((s, c) => s + valeurCompte(c), 0);
  const autres = autresActifs.reduce((s, a) => s + Number(a.valuations[0]?.value ?? 0) * part(a.ownerId), 0);
  const depart: Depart = { placements, liquidites, immobilier: snapshot.grossWorth - placements - liquidites - autres, autres };

  const aujourdhui = new Date();
  const dettes = Array.from({ length: annees + 1 }, (_, i) => {
    const date = new Date(Date.UTC(aujourdhui.getUTCFullYear() + i, aujourdhui.getUTCMonth(), aujourdhui.getUTCDate()));
    return loans.reduce(
      (s, l) =>
        s +
        loanRemainingAt(
          { startDate: l.startDate, initialAmount: Number(l.initialAmount), schedules: l.schedules.map((x) => ({ dueDate: x.dueDate, remainingAfter: Number(x.remainingAfter) })) },
          date
        ) *
          part(l.ownerId),
      0
    );
  });

  const contrats: Contrat[] = comptes
    .filter((c) => categoryForAccountType(c.accountType) === "INVESTISSEMENTS")
    .map((c) => {
      const lignesAvecFrais = c.holdings.filter((h) => h.fraisCourants !== null);
      return {
        id: c.id,
        label: c.label,
        valeur: valeurCompte(c),
        fraisPct: c.fraisGestion === null ? null : Number(c.fraisGestion),
        fraisFondsPct: lignesAvecFrais.length
          ? fraisPonderes(lignesAvecFrais.map((h) => ({ valeur: Number(h.totalValue), fraisPct: Number(h.fraisCourants) })))
          : null,
      };
    });
  // Frais moyens sur TOUS les placements (crypto comprise, sans frais), car la
  // projection les applique au total des placements.
  const horsContrats = Math.max(0, placements - contrats.reduce((s, c) => s + c.valeur, 0));
  const fraisMoyens = fraisPonderes([
    ...contrats.map((c) => ({ valeur: c.valeur, fraisPct: (c.fraisPct ?? 0) + (c.fraisFondsPct ?? 0) })),
    { valeur: horsContrats, fraisPct: 0 },
  ]);

  return {
    depart,
    dettes,
    epargneParDefaut: Math.max(0, Math.round((budget.actuel.revenus - budget.actuel.depenses) / 3)),
    contrats,
    fraisMoyens,
  };
}
