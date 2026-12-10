import { prisma } from "@/lib/db";
import { destinationsPossibles, emplacementsPossibles, validerNomCategorie } from "@/lib/categories";

export class CategorieErreur extends Error {}

const SELECTION = { id: true, name: true, type: true, parentId: true, personnalisee: true } as const;

export function listerCategories() {
  return prisma.category.findMany({ select: SELECTION, orderBy: { name: "asc" } });
}

const nomsFreres = async (parentId: string, sauf?: string) =>
  (await prisma.category.findMany({ where: { parentId, ...(sauf ? { id: { not: sauf } } : {}) }, select: { name: true } })).map((c) => c.name);

// Nouvelle catégorie, du même type que son emplacement (Revenus ou Dépenses).
export async function creerCategorie(nom: unknown, parentId: string) {
  const emplacement = emplacementsPossibles(await listerCategories()).find((e) => e.id === parentId);
  if (!emplacement) throw new CategorieErreur("Emplacement invalide.");
  const v = validerNomCategorie(nom, await nomsFreres(parentId));
  if (!v.ok) throw new CategorieErreur(v.erreur);
  await prisma.category.create({
    data: { name: v.nom, type: emplacement.type as "REVENU" | "DEPENSE", parentId, personnalisee: true },
  });
}

// Seules les catégories ajoutées sont renommables : celles d'origine sont
// retrouvées par leur nom (données initiales, règles par défaut).
export async function renommerCategorie(id: string, nom: unknown) {
  const c = await prisma.category.findUnique({ where: { id }, select: { parentId: true, personnalisee: true } });
  if (!c?.personnalisee || !c.parentId) throw new CategorieErreur("Seules tes catégories peuvent être renommées.");
  const v = validerNomCategorie(nom, await nomsFreres(c.parentId, id));
  if (!v.ok) throw new CategorieErreur(v.erreur);
  await prisma.category.update({ where: { id }, data: { name: v.nom } });
}

// Regroupement : une catégorie (d'origine ou ajoutée) passe sous une autre du
// même type. Les opérations déjà classées la suivent.
export async function deplacerCategorie(id: string, parentId: string) {
  const categories = await listerCategories();
  if (!destinationsPossibles(categories, id).some((d) => d.id === parentId)) throw new CategorieErreur("Déplacement impossible à cet endroit.");
  const c = categories.find((x) => x.id === id)!;
  const v = validerNomCategorie(c.name, await nomsFreres(parentId));
  if (!v.ok) throw new CategorieErreur(v.erreur);
  await prisma.category.update({ where: { id }, data: { parentId } });
}
