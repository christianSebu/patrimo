"use client";

import { useActionState, useState } from "react";
import { FORMES_SOCIETE, LIBELLES_FORME, libelleDetenteur, type FormeSociete } from "@/lib/societes";
import { creerSocieteAction, modifierSocieteAction, supprimerSocieteAction, type EtatSociete } from "./societes-actions";

type Societe = { id: string; name: string; type: FormeSociete; nbElements: number };

const CHAMP =
  "rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const BOUTON = "rounded-full border border-input px-3 py-1.5 text-xs transition-colors hover:bg-muted disabled:opacity-50";

function ChampsSociete({ nom = "", forme = "SCI" }: { nom?: string; forme?: FormeSociete }) {
  return (
    <>
      <input name="nom" required maxLength={80} defaultValue={nom} placeholder="Nom de la société" aria-label="Nom de la société" className={`${CHAMP} min-w-0 flex-1`} />
      <select name="forme" defaultValue={forme} aria-label="Forme juridique" className={CHAMP}>
        {FORMES_SOCIETE.map((f) => (
          <option key={f} value={f}>
            {LIBELLES_FORME[f]}
          </option>
        ))}
      </select>
    </>
  );
}

function LigneSociete({ societe }: { societe: Societe }) {
  const [edition, setEdition] = useState(false);
  const [etatModif, modifier, modifEnCours] = useActionState(
    async (etat: EtatSociete, formData: FormData) => {
      const r = await modifierSocieteAction(societe.id, etat, formData);
      if (r.ok) setEdition(false);
      return r;
    },
    {}
  );
  const [etatSuppr, supprimer, supprEnCours] = useActionState(async (): Promise<EtatSociete> => supprimerSocieteAction(societe.id), {});
  const erreur = etatModif.erreur ?? etatSuppr.erreur;

  return (
    <li className="space-y-2 py-3">
      {edition ? (
        <form action={modifier} className="flex flex-wrap gap-2">
          <ChampsSociete nom={societe.name} forme={societe.type} />
          <button type="submit" disabled={modifEnCours} className={BOUTON}>Enregistrer</button>
          <button type="button" onClick={() => setEdition(false)} className={BOUTON}>Annuler</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">
            {libelleDetenteur(societe)}
            <span className="ml-2 text-xs text-muted-foreground">{societe.nbElements} élément(s)</span>
          </span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setEdition(true)} className={BOUTON}>Modifier</button>
            <form action={supprimer}>
              <button
                type="submit"
                disabled={supprEnCours || societe.nbElements > 0}
                title={societe.nbElements > 0 ? "Rattachez d'abord ses éléments à un autre détenteur" : undefined}
                className={`${BOUTON} text-negatif`}
              >
                Supprimer
              </button>
            </form>
          </span>
        </div>
      )}
      {erreur && <p className="text-sm text-negatif">{erreur}</p>}
    </li>
  );
}

// Paramètres → Mes sociétés : chaque société a sa propre vue (tableau de bord,
// budget, projection…) et peut détenir comptes, biens, crédits et actifs.
export function MesSocietes({ societes }: { societes: Societe[] }) {
  const [etat, creer, enCours] = useActionState(creerSocieteAction, {});
  return (
    <div className="apparition max-w-xl space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      {societes.length > 0 ? (
        <ul className="divide-y divide-border">
          {societes.map((s) => (
            <LigneSociete key={s.id} societe={s} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Aucune société : tout est détenu à titre personnel.</p>
      )}
      <form action={creer} key={etat.ok ? societes.length : "saisie"} className="flex flex-wrap gap-2 border-t border-border pt-3">
        <ChampsSociete />
        <button type="submit" disabled={enCours} className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50">
          Ajouter
        </button>
      </form>
      {etat.erreur && <p className="text-sm text-negatif">{etat.erreur}</p>}
    </div>
  );
}
