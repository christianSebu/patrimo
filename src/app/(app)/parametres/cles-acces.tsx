"use client";

import { useEffect, useState, useTransition } from "react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { enregistrerCleAction, optionsEnregistrementAction, retirerCleAction } from "./cles-acces-actions";

type Cle = { id: string; nom: string; createdAt: Date; derniereUtilisation: Date | null };

const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "jamais");
const BOUTON = "rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-50";

// Paramètres → Double authentification → Clés d'accès (empreinte, visage).
export function ClesAcces({ cles, nomParDefaut, totpActif }: { cles: Cle[]; nomParDefaut: string; totpActif: boolean }) {
  const [compatible, setCompatible] = useState(false);
  const [nom, setNom] = useState(nomParDefaut);
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();

  useEffect(() => setCompatible(browserSupportsWebAuthn()), []);

  function enregistrer() {
    setErreur("");
    demarrer(async () => {
      try {
        const o = await optionsEnregistrementAction();
        if (!o.options) return setErreur(o.erreur ?? "Indisponible.");
        const reponse = await startRegistration({ optionsJSON: o.options });
        const r = await enregistrerCleAction(JSON.stringify(reponse), nom);
        if (r.erreur) setErreur(r.erreur);
      } catch (e) {
        setErreur(
          e instanceof Error && e.name === "InvalidStateError"
            ? "Cet appareil est déjà enregistré."
            : e instanceof Error && e.name === "NotAllowedError"
              ? "Enregistrement annulé."
              : "Enregistrement impossible sur cet appareil."
        );
      }
    });
  }

  return (
    <div className="apparition max-w-xl space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      <p className="text-sm text-muted-foreground">
        Connexion d&apos;un toucher avec l&apos;empreinte, le visage ou le code de l&apos;appareil. L&apos;empreinte ne quitte jamais
        l&apos;appareil.
      </p>
      {cles.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {cles.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {c.nom}
                <span className="ml-2 text-xs text-muted-foreground">
                  ajouté le {date(c.createdAt)} · dernière utilisation : {date(c.derniereUtilisation)}
                </span>
              </span>
              <button type="button" disabled={enCours} onClick={() => demarrer(() => retirerCleAction(c.id))} className={`${BOUTON} text-negatif`}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}
      {compatible ? (
        <div className="flex flex-wrap items-center gap-2">
          <input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={60} aria-label="Nom de cet appareil" className="rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm" />
          <button type="button" onClick={enregistrer} disabled={enCours} className={BOUTON}>
            Enregistrer cet appareil
          </button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Ce navigateur ne gère pas les clés d&apos;accès.</p>
      )}
      {!totpActif && (
        <p className="text-xs text-alerte">
          Conseil : activez aussi le code ci-dessus. Il protège la connexion par mot de passe depuis un appareil non enregistré.
        </p>
      )}
      {erreur && <p className="text-sm text-negatif">{erreur}</p>}
    </div>
  );
}
