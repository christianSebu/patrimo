import { AssetBucket, CategoryType, OwnerType, RuleSource } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/db";
import { REGLES_FRAIS_BANCAIRES } from "../src/lib/frais-bancaires";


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
      {
        name: "Frais bancaires",
        type: CategoryType.DEPENSE,
        icon: "landmark",
        children: [
          { name: "Cotisations bancaires", type: CategoryType.DEPENSE },
          { name: "Commissions bancaires", type: CategoryType.DEPENSE },
          { name: "Agios", type: CategoryType.DEPENSE },
          { name: "Frais à l'étranger", type: CategoryType.DEPENSE },
        ],
      },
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
// de créer une règle depuis le libellé"). `priority` par défaut à 0 ; monté
// ponctuellement quand un motif doit être testé avant un autre plus général
// avec lequel il se chevauche (ex. "UBER EATS" avant "UBER").
const defaultRules: { pattern: string; categoryName: string; priority?: number }[] = [
  { pattern: "EDF|ENGIE|TOTAL ?ENERGIES|VEOLIA|SUEZ|EAU DE PARIS", categoryName: "Énergie" },
  {
    pattern:
      "CARREFOUR|LECLERC|AUCHAN|MONOPRIX|LIDL|INTERMARCHE|CASINO|FRANPRIX|BIOCOOP|SPAR|NATURALIA|SUPER ?U|HYPER ?U|U EXPRESS|PICARD|GRAND FRAIS",
    categoryName: "Alimentation",
  },
  { pattern: "DELIVEROO|UBER ?EATS|JUST ?EAT|FRICHTI", categoryName: "Alimentation", priority: 5 },
  {
    pattern:
      "SNCF|RATP|UBER|BLABLACAR|AUTOROUTE|VINCI ?AUTOROUTES|SHELL|ESSO|TOTALENERGIES STATION|PARKING|Q-PARK|INDIGO PARK|EFFIA|FLIXBUS|AIR FRANCE|RYANAIR|EASYJET|OUIGO|TAXI G7|LECAB",
    categoryName: "Transport",
  },
  {
    pattern: "NETFLIX|SPOTIFY|AMAZON PRIME|DISNEY\\+|CANAL\\+|DEEZER|APPLE\\.COM/BILL|ORANGE|\\bSFR\\b|BOUYGUES ?TELECOM|FREE ?MOBILE|MICROSOFT 365|ICLOUD|GOOGLE ?(ONE|STORAGE)|ADOBE",
    categoryName: "Abonnements",
  },
  {
    pattern: "PHARMACIE|CPAM|MUTUELLE|DOCTOLIB|HOPITAL|CLINIQUE|OPTICIEN|KRYS|AFFLELOU|DENTISTE|LABORATOIRE",
    categoryName: "Santé",
  },
  {
    pattern: "MAIF|MACIF|\\bAXA\\b|ALLIANZ|\\bGMF\\b|MATMUT|ASSURANCE|GENERALI|GROUPAMA|APRIL|LUKO|LEOCARE",
    categoryName: "Assurances",
  },
  { pattern: "\\bLOYER\\b|SYNDIC|COPROPRIETE", categoryName: "Logement" },
  { pattern: "DGFIP|IMPOTS|TRESOR PUBLIC|URSSAF", categoryName: "Impôts" },
  { pattern: "VIREMENT SALAIRE|\\bSALAIRE\\b|PAYROLL", categoryName: "Salaire" },
  { pattern: "\\bDIVIDENDE", categoryName: "Dividendes" },
  {
    pattern:
      "MCDONALD|BURGER ?KING|\\bKFC\\b|\\bQUICK\\b|CINEMA|\\bUGC\\b|PATHE|GAUMONT|FNAC|DECATHLON|BASIC ?FIT|FITNESS ?PARK",
    categoryName: "Loisirs",
  },
  {
    pattern: "ZARA|\\bH&M\\b|UNIQLO|SHEIN|VINTED|AMAZON\\.FR|AMAZON MKTPLACE|CDISCOUNT|SEPHORA|NOCIBE|COTISATION CARTE|FRAIS TENUE DE COMPTE",
    categoryName: "Autres dépenses",
  },
  // Plus prioritaires que la règle « Autres dépenses » ci-dessus (COTISATION CARTE, FRAIS TENUE DE COMPTE).
  ...REGLES_FRAIS_BANCAIRES,
];

async function seedCategorizationRules() {
  for (const rule of defaultRules) {
    const category = await prisma.category.findFirst({ where: { name: rule.categoryName } });
    if (!category) continue;
    const existing = await prisma.categorizationRule.findFirst({
      where: { pattern: rule.pattern, source: RuleSource.DEFAULT },
    });
    if (existing) {
      await prisma.categorizationRule.update({
        where: { id: existing.id },
        data: { categoryId: category.id, priority: rule.priority ?? 0 },
      });
    } else {
      await prisma.categorizationRule.create({
        data: { pattern: rule.pattern, categoryId: category.id, source: RuleSource.DEFAULT, priority: rule.priority ?? 0 },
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
  // Une catégorie d'origine déplacée par l'utilisateur (Paramètres → Catégories)
  // est retrouvée par son nom où qu'elle soit, et laissée à sa nouvelle place.
  const existing = await prisma.category.findFirst({
    where: parentId ? { name: node.name, type: node.type, personnalisee: false, parentId: { not: null } } : { name: node.name, parentId: null },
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

// Seul le détenteur Personnel est créé : chacun ajoute ses sociétés dans
// Paramètres → Mes sociétés.
async function seedOwners() {
  const existe = await prisma.owner.findFirst({ where: { type: OwnerType.PERSONNEL } });
  if (!existe) await prisma.owner.create({ data: { name: "Personnel", type: OwnerType.PERSONNEL } });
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
