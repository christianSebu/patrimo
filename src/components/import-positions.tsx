"use client";

import { useState, useTransition } from "react";
import { decoderFichier, lireCsv } from "@/lib/import-csv/csv";
import { FORMATS_DATE, type FormatDate } from "@/lib/import-csv/reglages";
import { detecterReglagesPositions, type ReglagesPositions } from "@/lib/import-csv/positions";
import { annulerImportPositionsAction, apercuPositionsAction, importerPositionsAction } from "@/app/(app)/comptes/[id]/import-positions-actions";
import { Amount } from "@/components/amount";
import { formatDate } from "@/lib/format";

type Apercu = Extract<Awaited<ReturnType<typeof apercuPositionsAction>>, { ok: true }>["valeur"];
type Colonne = "colLibelle" | "colIsin" | "colQuantite" | "colCours" | "colValeur" | "colPru" | "colDate";

const TAILLE_MAX = 2 * 1024 * 1024;
const CHAMP =
  "rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
const COLONNES: { cle: Colonne; label: string; facultative: boolean }[] = [
  { cle: "colLibelle", label: "Libellé", facultative: false },
  { cle: "colIsin", label: "ISIN", facultative: true },
  { cle: "colQuantite", label: "Quantité", facultative: true },
  { cle: "colCours", label: "Cours", facultative: true },
  { cle: "colValeur", label: "Valeur", facultative: true },
  { cle: "colPru", label: "PRU", facultative: true },
  { cle: "colDate", label: "Date", facultative: true },
];

// Réglages mémorisés du compte, gardés s'ils tiennent dans les colonnes du nouveau fichier.
function reglagesInitiaux(texte: string, memorises: ReglagesPositions | null) {
  const detecte = detecterReglagesPositions(texte);
  if (!memorises) return detecte;
  const entetes = lireCsv(texte, memorises.separateur)[memorises.lignesIgnorees] ?? [];
  const cols = COLONNES.map((c) => memorises[c.cle] ?? 0);
  return cols.every((c) => c < entetes.length) ? { reglages: memorises, entetes } : detecte;
}

// Import CSV des positions d'un PEA, CTO, assurance-vie ou PER (#50) :
// fichier → colonnes devinées et corrigeables → aperçu → import, annulable.
export function ImportPositions({
  accountId,
  reglagesMemorises,
  dernierImport,
}: {
  accountId: string;
  reglagesMemorises: ReglagesPositions | null;
  dernierImport: { id: string; nomFichier: string; nbLignes: number; createdAt: Date } | null;
}) {
  const [fichier, setFichier] = useState<{ nom: string; texte: string } | null>(null);
  const [reglages, setReglages] = useState<ReglagesPositions | null>(null);
  const [entetes, setEntetes] = useState<string[]>([]);
  const [retirerAbsentes, setRetirerAbsentes] = useState(false);
  const [majSolde, setMajSolde] = useState(true);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [message, setMessage] = useState<{ type: "erreur" | "succes"; texte: string } | null>(null);
  const [occupe, demarrer] = useTransition();

  function modifier(r: Partial<ReglagesPositions>) {
    if (!reglages || !fichier) return;
    const nouveaux = { ...reglages, ...r };
    setReglages(nouveaux);
    setApercu(null);
    if (r.lignesIgnorees !== undefined) setEntetes(lireCsv(fichier.texte, nouveaux.separateur)[nouveaux.lignesIgnorees] ?? []);
  }

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setApercu(null);
    setMessage(null);
    if (!f) return;
    if (f.size > TAILLE_MAX) {
      setFichier(null);
      setMessage({ type: "erreur", texte: "Fichier trop volumineux (2 Mo au plus)." });
      return;
    }
    const texte = decoderFichier(new Uint8Array(await f.arrayBuffer()));
    const initial = reglagesInitiaux(texte, reglagesMemorises);
    setFichier({ nom: f.name, texte });
    setReglages(initial.reglages);
    setEntetes(initial.entetes);
  }

  function voirApercu(retirer = retirerAbsentes) {
    if (!fichier || !reglages) return;
    demarrer(async () => {
      const r = await apercuPositionsAction(accountId, fichier.texte, reglages, retirer);
      if (r.ok) setApercu(r.valeur);
      else setMessage({ type: "erreur", texte: r.erreur });
    });
  }

  function importer() {
    if (!fichier || !reglages) return;
    demarrer(async () => {
      const r = await importerPositionsAction(accountId, fichier.texte, reglages, fichier.nom, { retirerAbsentes, majSolde });
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      const { creees, misesAJour, retirees } = r.valeur;
      setMessage({ type: "succes", texte: `${creees} position(s) créée(s), ${misesAJour} mise(s) à jour, ${retirees} retirée(s).` });
      setFichier(null);
      setReglages(null);
      setApercu(null);
    });
  }

  function annuler(id: string) {
    demarrer(async () => {
      const r = await annulerImportPositionsAction(id);
      setMessage(r.ok ? { type: "succes", texte: "Import annulé : positions et solde rétablis." } : { type: "erreur", texte: r.erreur });
    });
  }

  const colonnes = entetes.map((e, i) => (
    <option key={i} value={i}>
      {e || `Colonne ${i + 1}`}
    </option>
  ));
  const ecart = apercu ? Math.round((apercu.sommePositions - apercu.soldeCompte) * 100) / 100 : 0;

  return (
    <details className="group rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      <summary className="cursor-pointer text-sm font-medium">Importer les positions (CSV)</summary>
      <div className="mt-3 space-y-4">
        <p className="text-xs text-muted-foreground">
          Export du portefeuille de votre banque ou assureur. Les lignes sont rapprochées par ISIN, sinon par libellé ; la poche espèces n&apos;est
          jamais touchée.
        </p>
        <input type="file" accept=".csv,text/csv,text/plain" onChange={choisir} className="block text-sm" aria-label="Portefeuille CSV" />

        {reglages && fichier && (
          <div className="grid gap-3 sm:grid-cols-3">
            {COLONNES.map((c) => (
              <label key={c.cle} className="space-y-1 text-xs text-muted-foreground">
                {c.label}
                <select
                  className={`${CHAMP} block w-full`}
                  value={reglages[c.cle] ?? ""}
                  onChange={(e) => modifier({ [c.cle]: e.target.value === "" ? null : Number(e.target.value) })}
                >
                  {c.facultative && <option value="">Aucune</option>}
                  {colonnes}
                </select>
              </label>
            ))}
            {reglages.colDate !== null && (
              <label className="space-y-1 text-xs text-muted-foreground">
                Format de date
                <select className={`${CHAMP} block w-full`} value={reglages.formatDate} onChange={(e) => modifier({ formatDate: e.target.value as FormatDate })}>
                  {FORMATS_DATE.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="space-y-1 text-xs text-muted-foreground">
              Lignes avant l&apos;en-tête
              <input
                type="number"
                min={0}
                max={199}
                className={`${CHAMP} block w-full`}
                value={reglages.lignesIgnorees}
                onChange={(e) => modifier({ lignesIgnorees: Math.max(0, Math.min(199, Number(e.target.value) || 0)) })}
              />
            </label>
            <div className="space-y-1.5 sm:col-span-3">
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={retirerAbsentes}
                  onChange={(e) => {
                    setRetirerAbsentes(e.target.checked);
                    if (apercu) voirApercu(e.target.checked);
                  }}
                />
                Retirer les positions absentes du fichier
              </label>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={majSolde} onChange={(e) => setMajSolde(e.target.checked)} />
                Mettre à jour le solde du compte avec le total des positions
              </label>
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                disabled={occupe || (reglages.colCours === null && reglages.colValeur === null)}
                onClick={() => voirApercu()}
                className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-50"
              >
                {occupe && !apercu ? "Analyse…" : "Voir l'aperçu"}
              </button>
              {reglages.colCours === null && reglages.colValeur === null && (
                <span className="ml-2 text-xs text-muted-foreground">Choisissez une colonne Cours ou Valeur.</span>
              )}
            </div>
          </div>
        )}

        {apercu && (
          <div className="space-y-3 text-sm">
            <p>
              <strong>{apercu.nouvelles.length} nouvelle(s)</strong> · {apercu.misesAJour.length} mise(s) à jour · {apercu.retirees.length} retirée(s)
              {apercu.doublons.length > 0 && ` · ${apercu.doublons.length} doublon(s) ignoré(s)`}
              {apercu.illisibles.length > 0 && ` · ${apercu.illisibles.length} illisible(s)`}
            </p>
            <p className="text-muted-foreground">
              Total après import <Amount value={apercu.sommePositions} /> · solde actuel <Amount value={apercu.soldeCompte} />
              {ecart !== 0 && (
                <>
                  {" "}
                  (écart {ecart > 0 ? "+" : ""}
                  <Amount value={ecart} />)
                </>
              )}
            </p>
            {apercu.illisibles.length > 0 && (
              <ul className="text-xs text-muted-foreground">
                {apercu.illisibles.slice(0, 10).map((i) => (
                  <li key={i.ligne}>
                    Ligne {i.ligne} : {i.raison}
                  </li>
                ))}
                {apercu.illisibles.length > 10 && <li>… et {apercu.illisibles.length - 10} autre(s)</li>}
              </ul>
            )}
            {(apercu.nouvelles.length > 0 || apercu.misesAJour.length > 0 || apercu.retirees.length > 0) && (
              <ul className="divide-y divide-border">
                {apercu.nouvelles.map((p, i) => (
                  <li key={`n${i}`} className="flex justify-between gap-3 py-1">
                    <span>
                      <span className="text-positif">+</span> {p.libelle}
                      {p.isin && <span className="ml-1 text-xs text-muted-foreground">{p.isin}</span>}
                    </span>
                    <Amount value={p.valeur} />
                  </li>
                ))}
                {apercu.misesAJour.map((p, i) => (
                  <li key={`m${i}`} className="flex justify-between gap-3 py-1">
                    <span>
                      <span className="text-muted-foreground">↻</span> {p.libelle}
                    </span>
                    <Amount value={p.valeur} />
                  </li>
                ))}
                {apercu.retirees.map((l, i) => (
                  <li key={`r${i}`} className="py-1 text-muted-foreground line-through">
                    {l}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              disabled={occupe || apercu.nouvelles.length + apercu.misesAJour.length + apercu.retirees.length === 0}
              onClick={importer}
              className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {occupe ? "Import…" : "Importer"}
            </button>
          </div>
        )}

        {dernierImport && (
          <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            Dernier import : {dernierImport.nomFichier} · {dernierImport.nbLignes} ligne(s) · {formatDate(dernierImport.createdAt)}
            <button type="button" disabled={occupe} onClick={() => annuler(dernierImport.id)} className="text-destructive hover:underline disabled:opacity-50">
              Annuler
            </button>
          </p>
        )}

        {message && (
          <p role="status" className={`text-sm ${message.type === "erreur" ? "text-destructive" : "text-positif"}`}>
            {message.texte}
          </p>
        )}
      </div>
    </details>
  );
}
