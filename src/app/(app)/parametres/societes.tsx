"use client";

import { useActionState, useState } from "react";
import { FORMES_SOCIETE, LIBELLES_FORME, libelleDetenteur, type FormeSociete } from "@/lib/societes";
import {
  creerSocieteAction,
  enregistrerParticipationAction,
  modifierSocieteAction,
  retirerParticipationAction,
  supprimerSocieteAction,
  type EtatSociete,
} from "./societes-actions";

type Societe = {
  id: string;
  name: string;
  type: FormeSociete;
  nbElements: number;
  associes: { detenteurId: string; pourcentage: number }[];
  partReelle: number;
};

const pourcent = (n: number) => `${Math.round(n * 10) / 10} %`.replace(".", ",");

// Mode Holding : associés d'une société (l'utilisateur ou une autre de ses sociétés) et part
// réelle de l'utilisateur, calculée en cascade.
function Associes({ societe, toutes, personnelId }: { societe: Societe; toutes: Societe[]; personnelId: string }) {
  const nom = (id: string) => {
    if (id === personnelId) return "Toi";
    const s = toutes.find((x) => x.id === id);
    return s ? libelleDetenteur(s) : "Société supprimée";
  };
  const [etat, ajouter, enCours] = useActionState(enregistrerParticipationAction.bind(null, societe.id), {});
  const [etatRetrait, retirer] = useActionState(
    async (_e: EtatSociete, formData: FormData): Promise<EtatSociete> => retirerParticipationAction(societe.id, String(formData.get("detenteurId"))),
    {}
  );
  const total = societe.associes.reduce((s, a) => s + a.pourcentage, 0);
  const candidats = [{ id: personnelId, libelle: "Toi" }, ...toutes.filter((s) => s.id !== societe.id).map((s) => ({ id: s.id, libelle: libelleDetenteur(s) }))];
  return (
    <div className="space-y-2 pl-1 text-xs text-muted-foreground">
      <p>
        <span className="font-medium text-foreground">Mode Holding</span> · ta part réelle : <strong className="text-foreground">{pourcent(societe.partReelle * 100)}</strong>
        {societe.associes.length === 0 ? " (aucun associé saisi : comptée à 100 %)" : ` · total saisi ${pourcent(total)}`}
      </p>
      {societe.associes.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {societe.associes.map((a) => (
            <li key={a.detenteurId} className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5">
              {nom(a.detenteurId)} {pourcent(a.pourcentage)}
              <form action={retirer}>
                <input type="hidden" name="detenteurId" value={a.detenteurId} />
                <button type="submit" aria-label={`Retirer ${nom(a.detenteurId)}`} className="text-negatif">
                  ✕
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={ajouter} className="flex flex-wrap items-center gap-2">
        <select name="detenteurId" aria-label="Associé" className={CHAMP}>
          {candidats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.libelle}
            </option>
          ))}
        </select>
        <input name="pourcentage" inputMode="decimal" required placeholder="%" aria-label="Pourcentage détenu" className={`${CHAMP} w-20`} />
        <button type="submit" disabled={enCours} className={BOUTON}>
          Ajouter un associé
        </button>
      </form>
      {(etat.erreur ?? etatRetrait.erreur) && <p className="text-sm text-negatif">{etat.erreur ?? etatRetrait.erreur}</p>}
    </div>
  );
}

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

function LigneSociete({ societe, toutes, personnelId }: { societe: Societe; toutes: Societe[]; personnelId: string }) {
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
      <Associes societe={societe} toutes={toutes} personnelId={personnelId} />
    </li>
  );
}

// Paramètres → Mes sociétés : chaque société peut détenir comptes, biens,
// crédits et actifs ; toutes forment la vue Professionnel.
export function MesSocietes({ societes, personnelId }: { societes: Societe[]; personnelId: string }) {
  const [etat, creer, enCours] = useActionState(creerSocieteAction, {});
  return (
    <div className="apparition max-w-xl space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      {societes.length > 0 ? (
        <ul className="divide-y divide-border">
          {societes.map((s) => (
            <LigneSociete key={s.id} societe={s} toutes={societes} personnelId={personnelId} />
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
      <p className="text-xs text-muted-foreground">
        Ne saisissez pas les parts d&apos;une de vos sociétés comme actif d&apos;une autre : la détention est déjà prise en
        compte ici.
      </p>
    </div>
  );
}
