import { prisma } from "@/lib/db";
import { Prisma, type AccountType } from "@/generated/prisma/client";
import { jourParis } from "@/lib/budget-calcul";
import { convertirPositions, planImport, type PositionExistante, type ReglagesPositions } from "@/lib/import-csv/positions";
import { ImportImpossibleError } from "@/lib/data/import-releve";

// Import CSV des positions (#50) sur un compte PEA, CTO, assurance-vie ou PER
// en saisie manuelle. La poche espèces (ligne sans ISIN de classe Liquidités)
// n'est jamais touchée ; le holding générique (solde global saisi à
// l'ouverture, au nom du compte) est remplacé par le détail importé.

export const TYPES_IMPORT_POSITIONS: AccountType[] = ["PEA", "PEA_PME", "CTO", "ASSURANCE_VIE", "PER_INDIVIDUEL", "PER_ENTREPRISE"];

type Holding = Prisma.HoldingGetPayload<{ include: { assetClass: { select: { bucket: true } } } }>;
const enExistante = (h: Holding): PositionExistante => ({
  id: h.id,
  isin: h.isin,
  label: h.label,
  quantity: h.quantity === null ? null : Number(h.quantity),
  unitValue: h.unitValue === null ? null : Number(h.unitValue),
  averageCost: h.averageCost === null ? null : Number(h.averageCost),
  totalValue: Number(h.totalValue),
});

async function analyser(accountId: string, texte: string, reglages: ReglagesPositions, retirerAbsentes: boolean) {
  const compte = await prisma.account.findUnique({
    where: { id: accountId },
    select: { label: true, feedMode: true, accountType: true, currentBalance: true, holdings: { include: { assetClass: { select: { bucket: true } } } } },
  });
  if (!compte) throw new ImportImpossibleError("Compte introuvable.");
  if (compte.feedMode !== "MANUAL" || !TYPES_IMPORT_POSITIONS.includes(compte.accountType)) {
    throw new ImportImpossibleError("L'import de portefeuille est réservé aux PEA, CTO, assurances-vie et PER en saisie manuelle.");
  }
  const especes = compte.holdings.filter((h) => h.isin === null && h.assetClass.bucket === "LIQUIDITES");
  const generique = compte.holdings.some((h) => h.isin !== null)
    ? []
    : compte.holdings.filter((h) => h.isin === null && h.label === compte.label && h.assetClass.bucket !== "LIQUIDITES");
  const lignes = compte.holdings.filter((h) => !especes.includes(h) && !generique.includes(h));
  const lu = convertirPositions(texte, reglages);
  const plan = planImport(lignes.map(enExistante), lu.positions, { retirerAbsentes });
  plan.retirer.push(...generique.map((h) => h.id));
  plan.avant.push(...generique.map(enExistante));
  return { compte, lu, plan, holdings: compte.holdings, especes: especes.reduce((s, h) => s + Number(h.totalValue), 0) };
}

export async function apercuImportPositions(accountId: string, texte: string, reglages: ReglagesPositions, retirerAbsentes: boolean) {
  const { compte, lu, plan, holdings, especes } = await analyser(accountId, texte, reglages, retirerAbsentes);
  const nom = new Map(holdings.map((h) => [h.id, h.label]));
  const somme = Math.round((lu.positions.reduce((s, p) => s + p.valeur, 0) + especes) * 100) / 100;
  return {
    nouvelles: plan.creer.map((c) => ({ libelle: c.label, isin: c.isin, valeur: c.totalValue, classe: c.classe })),
    misesAJour: plan.maj.map((m) => ({ libelle: nom.get(m.id) ?? "", valeur: m.data.totalValue })),
    retirees: plan.retirer.map((id) => nom.get(id) ?? ""),
    doublons: plan.doublons,
    illisibles: lu.illisibles,
    sommePositions: somme,
    soldeCompte: Number(compte.currentBalance),
  };
}

type Etat = { creees: string[]; avant: Record<string, unknown>[]; solde: { avant: number; date: string; releveAvant: number | null } | null };

export async function importerPositions(
  accountId: string,
  texte: string,
  reglages: ReglagesPositions,
  nomFichier: string,
  { retirerAbsentes, majSolde }: { retirerAbsentes: boolean; majSolde: boolean }
) {
  const { compte, lu, plan, holdings } = await analyser(accountId, texte, reglages, retirerAbsentes);
  if (lu.positions.length === 0) throw new ImportImpossibleError("Aucune position lisible dans le fichier.");
  const classes = new Map((await prisma.assetClass.findMany({ select: { id: true, bucket: true } })).map((c) => [c.bucket, c.id]));
  const dates = lu.positions.map((p) => p.date?.getTime() ?? 0).filter(Boolean);
  const date = dates.length ? new Date(Math.max(...dates)) : jourParis(new Date());
  const touchees = new Set([...plan.maj.map((m) => m.id), ...plan.retirer]);
  // État complet d'avant (toutes colonnes) pour pouvoir recréer une position retirée.
  const avant = holdings.filter((h) => touchees.has(h.id)).map((h) => ({ ...h, assetClass: undefined }));

  return prisma.$transaction(async (tx) => {
    const creees: string[] = [];
    for (const c of plan.creer) {
      const { classe, ...data } = c;
      const h = await tx.holding.create({
        data: { ...data, accountId, assetClassId: classes.get(classe) ?? classes.get("AUTRE")!, valuationDate: date },
      });
      creees.push(h.id);
    }
    for (const m of plan.maj) await tx.holding.update({ where: { id: m.id }, data: { ...m.data, valuationDate: date } });
    if (plan.retirer.length) await tx.holding.deleteMany({ where: { id: { in: plan.retirer } } });

    let solde: Etat["solde"] = null;
    if (majSolde) {
      const total = await tx.holding.aggregate({ where: { accountId }, _sum: { totalValue: true } });
      const valeur = Number(total._sum.totalValue ?? 0);
      const releve = await tx.balanceSnapshot.findUnique({ where: { accountId_valuationDate: { accountId, valuationDate: date } } });
      solde = { avant: Number(compte.currentBalance), date: date.toISOString(), releveAvant: releve ? Number(releve.balance) : null };
      await tx.balanceSnapshot.upsert({
        where: { accountId_valuationDate: { accountId, valuationDate: date } },
        update: { balance: valeur, source: "MANUAL" },
        create: { accountId, valuationDate: date, balance: valeur, source: "MANUAL" },
      });
      await tx.account.update({ where: { id: accountId }, data: { currentBalance: valeur, lastValuedAt: new Date() } });
    }
    const etat: Etat = { creees, avant: avant as unknown as Record<string, unknown>[], solde };
    await tx.importPortefeuille.create({
      data: { accountId, nomFichier: nomFichier.slice(0, 200), nbLignes: lu.positions.length, etat: etat as unknown as Prisma.InputJsonValue },
    });
    await tx.account.update({ where: { id: accountId }, data: { importPositions: reglages as unknown as Prisma.InputJsonValue } });
    return { creees: creees.length, misesAJour: plan.maj.length, retirees: plan.retirer.length };
  });
}

// Annule le dernier import du compte : positions créées supprimées, positions
// modifiées ou retirées remises dans leur état d'avant, solde rétabli.
export async function annulerImportPositions(importId: string) {
  const imp = await prisma.importPortefeuille.findUnique({ where: { id: importId } });
  if (!imp) throw new ImportImpossibleError("Import introuvable.");
  const dernier = await prisma.importPortefeuille.findFirst({ where: { accountId: imp.accountId }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (dernier?.id !== imp.id) throw new ImportImpossibleError("Seul le dernier import peut être annulé.");
  const etat = imp.etat as unknown as Etat;
  await prisma.$transaction(async (tx) => {
    await tx.holding.deleteMany({ where: { id: { in: etat.creees } } });
    for (const brut of etat.avant) {
      const h = { ...brut, valuationDate: new Date(brut.valuationDate as string), createdAt: new Date(brut.createdAt as string) } as Prisma.HoldingUncheckedCreateInput;
      await tx.holding.upsert({ where: { id: h.id! }, update: h, create: h });
    }
    if (etat.solde) {
      const valuationDate = new Date(etat.solde.date);
      const cle = { accountId_valuationDate: { accountId: imp.accountId, valuationDate } };
      if (etat.solde.releveAvant === null) await tx.balanceSnapshot.deleteMany({ where: { accountId: imp.accountId, valuationDate } });
      else await tx.balanceSnapshot.update({ where: cle, data: { balance: etat.solde.releveAvant } });
      await tx.account.update({ where: { id: imp.accountId }, data: { currentBalance: etat.solde.avant } });
    }
    await tx.importPortefeuille.delete({ where: { id: imp.id } });
  });
}

export function listerImportsPositions(accountId: string) {
  return prisma.importPortefeuille.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, nomFichier: true, nbLignes: true, createdAt: true } });
}
