import { AssetBucket, CategoryType, OwnerType, RuleSource } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/db";

const owners: { name: string; type: OwnerType; legalName?: string }[] = [
  { name: "Personnel", type: OwnerType.PERSONNEL },
  { name: "EURL", type: OwnerType.EURL, legalName: "Mon EURL" },
  { name: "SCI", type: OwnerType.SCI, legalName: "Ma SCI" },
];

const assetClasses: { name: string; bucket: AssetBucket }[] = [
  { name: "Liquidités", bucket: AssetBucket.LIQUIDITES },
  { name: "Actions", bucket: AssetBucket.ACTIONS },
  { name: "Obligations", bucket: AssetBucket.OBLIGATIONS },
  { name: "Immobilier (SCPI/OPCI)", bucket: AssetBucket.IMMOBILIER },
  { name: "Fonds euro", bucket: AssetBucket.FONDS_EURO },
  { name: "Crypto", bucket: AssetBucket.CRYPTO },
  { name: "Autre", bucket: AssetBucket.AUTRE },
];

type CategorySeed = {
  name: string;
  type: CategoryType;
  icon?: string;
  children?: CategorySeed[];
};

const categories: CategorySeed[] = [
  {
    name: "Revenus",
    type: CategoryType.REVENU,
    icon: "wallet",
    children: [
      { name: "Salaire", type: CategoryType.REVENU, icon: "briefcase" },
      { name: "Revenus fonciers", type: CategoryType.REVENU, icon: "home" },
      { name: "Dividendes", type: CategoryType.REVENU, icon: "trending-up" },
      { name: "Autres revenus", type: CategoryType.REVENU, icon: "plus-circle" },
    ],
  },
  {
    name: "Dépenses",
    type: CategoryType.DEPENSE,
    icon: "shopping-cart",
    children: [
      { name: "Logement", type: CategoryType.DEPENSE, icon: "home" },
      { name: "Énergie", type: CategoryType.DEPENSE, icon: "zap" },
      { name: "Alimentation", type: CategoryType.DEPENSE, icon: "shopping-bag" },
      { name: "Transport", type: CategoryType.DEPENSE, icon: "car" },
      { name: "Santé", type: CategoryType.DEPENSE, icon: "heart" },
      { name: "Assurances", type: CategoryType.DEPENSE, icon: "shield" },
      { name: "Abonnements", type: CategoryType.DEPENSE, icon: "repeat" },
      { name: "Loisirs", type: CategoryType.DEPENSE, icon: "smile" },
      { name: "Impôts", type: CategoryType.DEPENSE, icon: "file-text" },
      { name: "Autres dépenses", type: CategoryType.DEPENSE, icon: "more-horizontal" },
    ],
  },
  {
    name: "Épargne",
    type: CategoryType.EPARGNE,
    icon: "piggy-bank",
    children: [
      { name: "Versement épargne réglementée", type: CategoryType.EPARGNE, icon: "piggy-bank" },
      { name: "Versement PEA", type: CategoryType.EPARGNE, icon: "trending-up" },
      { name: "Versement assurance-vie", type: CategoryType.EPARGNE, icon: "umbrella" },
      { name: "Versement PER", type: CategoryType.EPARGNE, icon: "lock" },
    ],
  },
  {
    name: "Transferts internes",
    type: CategoryType.TRANSFERT,
    icon: "shuffle",
  },
];

// §7.4 — règles par défaut livrées avec l'app (priorité basse, toujours
// évaluées après les règles USER créées par l'utilisateur). Motifs courants
// pour des commerçants/organismes français — imparfait par nature (V1 sans
// ML), l'utilisateur affine via la catégorisation manuelle (§7.4 : "propose
// de créer une règle depuis le libellé").
const defaultRules: { pattern: string; categoryName: string }[] = [
  { pattern: "EDF|ENGIE|TOTAL ?ENERGIES", categoryName: "Énergie" },
  { pattern: "CARREFOUR|LECLERC|AUCHAN|MONOPRIX|LIDL|INTERMARCHE|CASINO|FRANPRIX|BIOCOOP|SPAR", categoryName: "Alimentation" },
  { pattern: "SNCF|RATP|UBER|BLABLACAR|AUTOROUTE|VINCI ?AUTOROUTES|SHELL|ESSO|TOTALENERGIES STATION", categoryName: "Transport" },
  { pattern: "NETFLIX|SPOTIFY|AMAZON PRIME|DISNEY\\+|CANAL\\+|DEEZER|APPLE\\.COM/BILL", categoryName: "Abonnements" },
  { pattern: "PHARMACIE|CPAM|MUTUELLE|DOCTOLIB|HOPITAL|CLINIQUE", categoryName: "Santé" },
  { pattern: "MAIF|MACIF|\\bAXA\\b|ALLIANZ|\\bGMF\\b|MATMUT|ASSURANCE", categoryName: "Assurances" },
  { pattern: "\\bLOYER\\b|SYNDIC|COPROPRIETE", categoryName: "Logement" },
  { pattern: "DGFIP|IMPOTS|TRESOR PUBLIC|URSSAF", categoryName: "Impôts" },
  { pattern: "VIREMENT SALAIRE|\\bSALAIRE\\b|PAYROLL", categoryName: "Salaire" },
];

async function seedCategorizationRules() {
  for (const rule of defaultRules) {
    const category = await prisma.category.findFirst({ where: { name: rule.categoryName } });
    if (!category) continue;
    const existing = await prisma.categorizationRule.findFirst({
      where: { pattern: rule.pattern, source: RuleSource.DEFAULT },
    });
    if (existing) {
      await prisma.categorizationRule.update({ where: { id: existing.id }, data: { categoryId: category.id } });
    } else {
      await prisma.categorizationRule.create({
        data: { pattern: rule.pattern, categoryId: category.id, source: RuleSource.DEFAULT, priority: 0 },
      });
    }
  }
}

async function seedAssetClasses() {
  for (const assetClass of assetClasses) {
    await prisma.assetClass.upsert({
      where: { name: assetClass.name },
      update: { bucket: assetClass.bucket },
      create: assetClass,
    });
  }
}

async function seedCategoryNode(node: CategorySeed, parentId: string | null) {
  const existing = await prisma.category.findFirst({
    where: { name: node.name, parentId },
  });

  const category = existing
    ? await prisma.category.update({
        where: { id: existing.id },
        data: { type: node.type, icon: node.icon },
      })
    : await prisma.category.create({
        data: { name: node.name, type: node.type, icon: node.icon, parentId },
      });

  for (const child of node.children ?? []) {
    await seedCategoryNode(child, category.id);
  }
}

async function seedCategories() {
  for (const node of categories) {
    await seedCategoryNode(node, null);
  }
}

async function seedOwners() {
  for (const owner of owners) {
    const existing = await prisma.owner.findFirst({ where: { type: owner.type } });
    if (existing) {
      await prisma.owner.update({
        where: { id: existing.id },
        data: { name: owner.name, legalName: owner.legalName },
      });
    } else {
      await prisma.owner.create({ data: owner });
    }
  }
}

async function main() {
  await seedAssetClasses();
  await seedCategories();
  await seedOwners();
  await seedCategorizationRules();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
