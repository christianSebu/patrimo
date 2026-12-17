import { prisma } from "@/lib/db";
import { addMonths } from "@/lib/loans/schedule";
import { dateBudgetaire, debutDuMois, MARGE_SALAIRE_ANTICIPE_MS } from "@/lib/budget-calcul";
import { MOIS_REVENUS } from "@/lib/capacite-emprunt";
import { chargerParts } from "@/lib/data/participations";
import { resolveOwnerIds, type OwnerFilter } from "@/lib/data/dashboard";

// Catégorie des loyers encaissés (prisma/seed.ts), retenus à un pourcentage par les banques.
const CATEGORIE_LOYERS = "Revenus fonciers";

export type CreditEnCours = { id: string; label: string; mensualite: number; fin: Date; part: number };

// Données de la page Capacité d'emprunt (#57) : revenus des 6 derniers mois
// complets (comptes de la vie courante de la vue, comme le budget) et
// mensualités du mois en cours, assurance comprise, au prorata des parts.
export async function chargerCapaciteEmprunt(vue: OwnerFilter, maintenant = new Date()) {
  const ownerIds = await resolveOwnerIds(vue);
  const ownerWhere = ownerIds ? { ownerId: { in: ownerIds } } : {};
  const ceMois = debutDuMois(maintenant);
  const debut = addMonths(ceMois, -MOIS_REVENUS);

  const comptes = await prisma.account.findMany({ where: { ...ownerWhere, isActive: true, includeInBudget: true }, select: { id: true } });
  const transactions = comptes.length
    ? await prisma.transaction.findMany({
        where: {
          accountId: { in: comptes.map((c) => c.id) },
          isInternalTransfer: false,
          miseDeCote: false,
          category: { type: "REVENU" },
          bookingDate: { gte: new Date(debut.getTime() - MARGE_SALAIRE_ANTICIPE_MS) },
        },
        select: { amount: true, bookingDate: true, category: { select: { name: true } } },
      })
    : [];
  let total = 0;
  let loyers = 0;
  const mois = new Set<number>();
  for (const t of transactions) {
    // Date budgétaire, comme la page Budget : un salaire du 25 au 31 compte le mois suivant.
    const date = dateBudgetaire(t.bookingDate, t.category?.name);
    if (date < debut || date >= ceMois) continue;
    total += Number(t.amount);
    if (t.category?.name === CATEGORIE_LOYERS) loyers += Number(t.amount);
    mois.add(debutDuMois(date).getTime());
  }

  const [loans, parts] = await Promise.all([
    prisma.loan.findMany({
      where: ownerWhere,
      select: {
        id: true,
        label: true,
        ownerId: true,
        endDate: true,
        schedules: { where: { dueDate: { gte: ceMois, lt: addMonths(ceMois, 1) } }, select: { totalPayment: true } },
      },
      orderBy: { endDate: "asc" },
    }),
    chargerParts(),
  ]);
  const credits: CreditEnCours[] = loans
    .map((l) => {
      const part = parts.get(l.ownerId) ?? 1;
      const mensualite = l.schedules.reduce((s, e) => s + Number(e.totalPayment), 0) * part;
      return { id: l.id, label: l.label, mensualite: Math.round(mensualite * 100) / 100, fin: l.endDate, part };
    })
    .filter((c) => c.mensualite > 0);

  return { revenus: { total, loyers, moisAvecDonnees: mois.size }, credits };
}
