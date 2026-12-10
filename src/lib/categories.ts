// Catégories ajoutées par l'utilisateur (Paramètres → Catégories) — logique pure.
// Dépenses et revenus seulement ; deux niveaux sous la racine au plus
// (Dépenses › Alimentation › Restaurants), ce que montre le graphe des flux.

const LONGUEUR_MAX = 40;

type Categorie = { id: string; name: string; type: string; parentId: string | null };

// Casse et accents ignorés : « Energie » et « Énergie » sont le même nom.
const cle = (nom: string) => nom.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function validerNomCategorie(saisie: unknown, freres: string[]): { ok: true; nom: string } | { ok: false; erreur: string } {
  const nom = typeof saisie === "string" ? saisie.trim().replace(/\s+/g, " ") : "";
  if (!nom) return { ok: false, erreur: "Le nom est obligatoire." };
  if (nom.length > LONGUEUR_MAX) return { ok: false, erreur: `${LONGUEUR_MAX} caractères au plus.` };
  if (freres.some((f) => cle(f) === cle(nom))) return { ok: false, erreur: `« ${nom} » existe déjà à cet endroit.` };
  return { ok: true, nom };
}

/** Où une nouvelle catégorie peut aller : sous la racine Revenus ou Dépenses, ou sous une catégorie placée juste en dessous. */
export function emplacementsPossibles(categories: Categorie[]): { id: string; libelle: string; type: string }[] {
  const racines = categories.filter((c) => !c.parentId && (c.type === "REVENU" || c.type === "DEPENSE"));
  return racines.flatMap((r) => [
    { id: r.id, libelle: r.name, type: r.type },
    ...categories
      .filter((c) => c.parentId === r.id)
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((c) => ({ id: c.id, libelle: `${r.name} › ${c.name}`, type: r.type })),
  ]);
}

/**
 * Où une catégorie peut être déplacée : un emplacement du même type, sauf sa
 * place actuelle et elle-même. Une catégorie qui a des sous-catégories ne va
 * que directement sous la racine (deux niveaux au plus). Racines, épargne et
 * transferts ne se déplacent pas.
 */
export function destinationsPossibles(categories: Categorie[], id: string): { id: string; libelle: string; type: string }[] {
  const c = categories.find((x) => x.id === id);
  if (!c?.parentId || (c.type !== "REVENU" && c.type !== "DEPENSE")) return [];
  const aDesEnfants = categories.some((x) => x.parentId === id);
  return emplacementsPossibles(categories).filter(
    (e) => e.type === c.type && e.id !== id && e.id !== c.parentId && (!aDesEnfants || !categories.find((x) => x.id === e.id)?.parentId)
  );
}
