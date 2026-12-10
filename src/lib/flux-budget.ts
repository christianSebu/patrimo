import type { CategoryType } from "@/generated/prisma/client";

// Flux du budget (diagramme de Sankey de la page Budget) — logique pure.
// Revenus par catégorie → total → dépenses par grande catégorie, épargne et
// reste → détail des grandes catégories qui ont plusieurs sous-catégories.
// Montants nets par catégorie, comme agregerBudget : un remboursement vient
// en déduction ; une catégorie nette ≤ 0 n'apparaît pas ; TRANSFERT ignoré.

export type OperationFlux = { categoryId: string; montant: number; type: CategoryType };
type CategorieFlux = { id: string; name: string; parentId: string | null };

export type RoleFlux = "revenu" | "total" | "deficit" | "depense" | "epargne" | "reste";
// colonne : 0 revenus, 1 total, 2 grandes catégories, 3 détail.
export type NoeudFlux = { name: string; role: RoleFlux; colonne: number };
export type FluxBudget = { nodes: NoeudFlux[]; links: { source: number; target: number; value: number }[] };

const arrondi = (n: number) => Math.round(n * 100) / 100;

export function fluxBudget(operations: OperationFlux[], categories: CategorieFlux[]): FluxBudget | null {
  const parId = new Map(categories.map((c) => [c.id, c]));
  // Grande catégorie : l'ancêtre placé juste sous la racine (Dépenses, Épargne…).
  const groupe = (id: string) => {
    let c = parId.get(id);
    while (c?.parentId && parId.get(c.parentId)?.parentId) c = parId.get(c.parentId);
    return c;
  };

  const nets = new Map<string, { type: CategoryType; total: number }>();
  for (const o of operations) {
    if (o.type === "TRANSFERT") continue;
    const n = nets.get(o.categoryId) ?? { type: o.type, total: 0 };
    n.total += o.type === "REVENU" ? o.montant : -o.montant;
    nets.set(o.categoryId, n);
  }
  const positifs = [...nets].filter(([, n]) => arrondi(n.total) > 0);
  const revenus = positifs.filter(([, n]) => n.type === "REVENU");
  const sorties = positifs.filter(([, n]) => n.type !== "REVENU");
  const totalRevenus = arrondi(revenus.reduce((s, [, n]) => s + n.total, 0));
  const totalSorties = arrondi(sorties.reduce((s, [, n]) => s + n.total, 0));
  if (totalRevenus === 0 && totalSorties === 0) return null;

  const nodes: NoeudFlux[] = [];
  const links: FluxBudget["links"] = [];
  const noeud = (name: string, role: RoleFlux, colonne: number) => nodes.push({ name, role, colonne }) - 1;
  const lien = (source: number, target: number, value: number) => links.push({ source, target, value: arrondi(value) });

  const centre = noeud("Revenus", "total", 1);
  for (const [id, n] of revenus.sort((a, b) => b[1].total - a[1].total)) lien(noeud(parId.get(id)?.name ?? "Revenus", "revenu", 0), centre, n.total);
  if (totalSorties > totalRevenus) lien(noeud("Déficit", "deficit", 0), centre, totalSorties - totalRevenus);

  // Épargne regroupée en un seul nœud ; dépenses par grande catégorie.
  const groupes = new Map<string, { nom: string; role: RoleFlux; feuilles: [string, number][] }>();
  for (const [id, n] of sorties) {
    const epargne = n.type === "EPARGNE";
    const g = epargne ? undefined : groupe(id);
    const cle = epargne ? "epargne" : (g?.id ?? id);
    const entree = groupes.get(cle) ?? { nom: epargne ? "Épargne" : (g?.name ?? "Dépenses"), role: epargne ? "epargne" : "depense", feuilles: [] };
    entree.feuilles.push([id === g?.id ? `Autres ${entree.nom.toLowerCase()}` : (parId.get(id)?.name ?? "Autre"), n.total]);
    groupes.set(cle, entree);
  }
  const tries = [...groupes.values()]
    .map((g) => ({ ...g, total: g.feuilles.reduce((s, [, v]) => s + v, 0) }))
    .sort((a, b) => (a.role === b.role ? b.total - a.total : a.role === "depense" ? -1 : 1));
  for (const g of tries) {
    const i = noeud(g.nom, g.role, 2);
    lien(centre, i, g.total);
    if (g.feuilles.length < 2) continue;
    for (const [nom, v] of g.feuilles.sort((a, b) => b[1] - a[1])) lien(i, noeud(nom, g.role, 3), v);
  }
  if (totalRevenus > totalSorties) lien(centre, noeud("Reste", "reste", 2), totalRevenus - totalSorties);
  return { nodes, links };
}
