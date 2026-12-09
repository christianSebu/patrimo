"use client";

import { useActionState, useState } from "react";
import {
  confirmerActivationAction,
  demarrerActivationAction,
  desactiverAction,
  regenererCodesAction,
  type EtatDeuxFacteurs,
} from "./deux-facteurs-actions";

const CHAMP =
  "w-36 rounded-lg border border-input bg-transparent px-3 py-2 text-sm tracking-widest outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
const BOUTON = "rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-50";

function CodesSecours({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-2 rounded-lg border border-alerte/40 p-3">
      <p className="text-sm font-medium">Codes de secours — notez-les maintenant, ils ne seront plus affichés.</p>
      <p className="text-xs text-muted-foreground">Chacun permet une connexion sans le téléphone, une seule fois. Gardez-les hors du téléphone.</p>
      <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
        {codes.map((c) => (
          <li key={c}>{c.slice(0, 5)}-{c.slice(5)}</li>
        ))}
      </ul>
    </div>
  );
}

function FormulaireCode({ action, libelle, enCours }: { action: (f: FormData) => void; libelle: string; enCours: boolean }) {
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input name="code" required autoComplete="one-time-code" placeholder="Code" aria-label="Code" className={CHAMP} />
      <button type="submit" disabled={enCours} className={BOUTON}>{libelle}</button>
    </form>
  );
}

// Paramètres → Double authentification (TOTP), facultative.
export function DeuxFacteurs({ actif, codesRestants }: { actif: boolean; codesRestants: number }) {
  const [activation, setActivation] = useState<EtatDeuxFacteurs>({});
  const [demarrage, setDemarrage] = useState(false);
  const [etatConfirm, confirmer, confirmEnCours] = useActionState(confirmerActivationAction, {});
  const [etatRegen, regenerer, regenEnCours] = useActionState(regenererCodesAction, {});
  const [etatDesact, desactiverForm, desactEnCours] = useActionState(desactiverAction, {});
  const codes = etatConfirm.codesSecours ?? etatRegen.codesSecours;
  const erreur = activation.erreur ?? etatConfirm.erreur ?? etatRegen.erreur ?? etatDesact.erreur;

  async function demarrer() {
    setDemarrage(true);
    setActivation(await demarrerActivationAction());
    setDemarrage(false);
  }

  return (
    <div className="apparition max-w-xl space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      {codes && <CodesSecours codes={codes} />}
      {actif && !etatDesact.termine ? (
        <>
          <p className="text-sm">
            <span className="font-medium text-positif">Activée.</span> Un code est demandé à chaque connexion.{" "}
            <span className="text-muted-foreground">{codesRestants} code(s) de secours restant(s).</span>
          </p>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Régénérer les codes de secours (les anciens ne marcheront plus) :</p>
            <FormulaireCode action={regenerer} libelle="Régénérer" enCours={regenEnCours} />
            <p className="text-xs text-muted-foreground">Désactiver la double authentification :</p>
            <FormulaireCode action={desactiverForm} libelle="Désactiver" enCours={desactEnCours} />
          </div>
        </>
      ) : etatConfirm.codesSecours ? null : activation.activation ? (
        <div className="space-y-3">
          <p className="text-sm">1. Scannez ce QR code avec votre application d&apos;authentification (ou saisissez la clé).</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- QR en data URL, généré côté serveur */}
          <img src={activation.activation.qr} alt="QR code de configuration" width={180} height={180} className="rounded-lg bg-white p-2" />
          <p className="break-all font-mono text-xs text-muted-foreground">{activation.activation.cle.replace(/(.{4})/g, "$1 ")}</p>
          <p className="text-sm">2. Saisissez le code affiché pour confirmer :</p>
          <FormulaireCode action={confirmer} libelle="Activer" enCours={confirmEnCours} />
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Désactivée. Avec une application d&apos;authentification (Google Authenticator, 1Password, Bitwarden…), un code à 6
            chiffres sera demandé à chaque connexion.
          </p>
          <button type="button" onClick={demarrer} disabled={demarrage} className={BOUTON}>Activer</button>
        </div>
      )}
      {erreur && <p className="text-sm text-negatif">{erreur}</p>}
    </div>
  );
}
