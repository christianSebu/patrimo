"use client";

import { useActionState } from "react";
import { destinationsPossibles } from "@/lib/categories";
import { creerCategorieAction, deplacerCategorieAction, renommerCategorieAction } from "./categories-actions";

type Categorie = { id: string; name: string; type: string; parentId: string | null; personnalisee: boolean };
type Emplacement = { id: string; libelle: string; type: string };

const CHAMP =
  "rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const BOUTON =
  "rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50";

function Renommer({ categorie }: { categorie: Categorie }) {
  const [etat, envoyer, enCours] = useActionState(renommerCategorieAction.bind(null, categorie.id), {});
  return (
    <details className="group inline-block">
      <summary className="inline cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        Renommer
      </summary>
      <form action={envoyer} className="mt-2 flex flex-wrap items-center gap-2">
        <input name="nom" required maxLength={40} defaultValue={categorie.name} aria-label={`Nouveau nom pour ${categorie.name}`} className={CHAMP} />
        <button type="submit" disabled={enCours} className={BOUTON}>
          Enregistrer
        </button>
        {etat.erreur && <p className="w-full text-xs text-negatif">{etat.erreur}</p>}
      </form>
    </details>
  );
}

function Deplacer({ categorie, destinations }: { categorie: Categorie; destinations: Emplacement[] }) {
  const [etat, envoyer, enCours] = useActionState(deplacerCategorieAction.bind(null, categorie.id), {});
  return (
    <details className="group inline-block">
      <summary className="inline cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        Déplacer
      </summary>
      <form action={envoyer} className="mt-2 flex flex-wrap items-center gap-2">
        <select name="parentId" required aria-label={`Nouvel emplacement pour ${categorie.name}`} className={CHAMP}>
          {destinations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.libelle}
            </option>
          ))}
        </select>
        <button type="submit" disabled={enCours} className={BOUTON}>
          Déplacer
        </button>
        {etat.erreur && <p className="w-full text-xs text-negatif">{etat.erreur}</p>}
      </form>
    </details>
  );
}

function Ligne({ categorie, toutes }: { categorie: Categorie; toutes: Categorie[] }) {
  const enfants = toutes.filter((c) => c.parentId === categorie.id);
  const destinations = destinationsPossibles(toutes, categorie.id);
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm">{categorie.name}</span>
        {categorie.personnalisee && <span className="rounded-full border border-border px-2 text-[11px] text-muted-foreground">ajoutée</span>}
        {categorie.personnalisee && <Renommer categorie={categorie} />}
        {destinations.length > 0 && <Deplacer categorie={categorie} destinations={destinations} />}
      </div>
      {enfants.length > 0 && (
        <ul className="mt-1 border-l border-border pl-4">
          {enfants.map((e) => (
            <Ligne key={e.id} categorie={e} toutes={toutes} />
          ))}
        </ul>
      )}
    </li>
  );
}

// Catégories de revenus et de dépenses : ajout (sous Revenus, Dépenses ou une
// de leurs catégories), renommage des catégories ajoutées, et déplacement
// pour regrouper en catégories et sous-catégories.
export function Categories({ categories, emplacements }: { categories: Categorie[]; emplacements: Emplacement[] }) {
  const [etat, ajouter, enCours] = useActionState(creerCategorieAction, {});
  const racines = categories.filter((c) => !c.parentId && (c.type === "REVENU" || c.type === "DEPENSE"));
  const enfantsDe = (id: string) => categories.filter((c) => c.parentId === id);

  return (
    <div className="space-y-6">
      <form action={ajouter} className="space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <h3 className="text-sm font-medium">Ajouter une catégorie</h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            Nom
            <input name="nom" required maxLength={40} placeholder="Animaux, Cantine, Prime…" className={`block w-56 ${CHAMP}`} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Placée dans
            <select name="parentId" required className={`block w-64 ${CHAMP}`}>
              {emplacements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.libelle}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={enCours} className={BOUTON}>
            Ajouter
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Placée sous une catégorie existante (Dépenses › Alimentation), elle en devient le détail dans le graphe des
          flux. Les plafonds du budget se fixent alors sur ses sous-catégories, plus sur la catégorie elle-même.
        </p>
        {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
        {etat.ok && <p className="text-sm text-positif">Catégorie ajoutée.</p>}
      </form>

      <div className="grid gap-6 sm:grid-cols-2">
        {racines.map((r) => (
          <section key={r.id} className="space-y-1">
            <h3 className="text-sm font-medium text-muted-foreground">{r.name}</h3>
            <ul className="divide-y divide-border">
              {enfantsDe(r.id).map((c) => (
                <Ligne key={c.id} categorie={c} toutes={categories} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
