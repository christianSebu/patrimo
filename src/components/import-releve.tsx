"use client";

import { useState, useTransition } from "react";
import { decoderFichier, lireCsv } from "@/lib/import-csv/csv";
import { detecterReglages, FORMATS_DATE, type FormatDate, type Reglages } from "@/lib/import-csv/reglages";
import { apercuImportAction, importerReleveAction } from "@/app/(app)/comptes/[id]/import-actions";
import { Amount } from "@/components/amount";
import { formatDate } from "@/lib/format";

type Apercu = Extract<Awaited<ReturnType<typeof apercuImportAction>>, { ok: true }>["valeur"];

const TAILLE_MAX = 2 * 1024 * 1024;
const CHAMP =
  "rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

// Réglages mémorisés du compte, gardés s'ils tiennent dans les colonnes du nouveau fichier.
function reglagesInitiaux(texte: string, memorises: Reglages | null): { reglages: Reglages; entetes: string[] } {
  const detecte = detecterReglages(texte);
  if (!memorises) return detecte;
  const lignes = lireCsv(texte, memorises.separateur);
  const entetes = lignes[memorises.lignesIgnorees] ?? [];
  const cols = [memorises.colDate, memorises.colLibelle, memorises.colSolde ?? 0, ...(memorises.montant.mode === "signe" ? [memorises.montant.col] : [memorises.montant.colDebit, memorises.montant.colCredit])];
  return cols.every((c) => c < entetes.length) ? { reglages: memorises, entetes } : detecte;
}

// Import d'un relevé CSV sur un compte manuel (#37) : fichier → réglages
// devinés et corrigeables → aperçu → import.
export function ImportReleve({
  accountId,
  reglagesMemorises,
  categories,
}: {
  accountId: string;
  reglagesMemorises: Reglages | null;
  categories: { id: string; name: string }[];
}) {
  const nomCategorie = new Map(categories.map((c) => [c.id, c.name]));
  const [fichier, setFichier] = useState<{ nom: string; texte: string } | null>(null);
  const [reglages, setReglages] = useState<Reglages | null>(null);
  const [entetes, setEntetes] = useState<string[]>([]);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [message, setMessage] = useState<{ type: "erreur" | "succes"; texte: string } | null>(null);
  const [occupe, demarrer] = useTransition();

  function modifier(r: Partial<Reglages>) {
    if (!reglages || !fichier) return;
    const nouveaux = { ...reglages, ...r };
    setReglages(nouveaux);
    setApercu(null);
    if (r.separateur !== undefined || r.lignesIgnorees !== undefined) {
      setEntetes(lireCsv(fichier.texte, nouveaux.separateur)[nouveaux.lignesIgnorees] ?? []);
    }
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

  function voirApercu() {
    if (!fichier || !reglages) return;
    demarrer(async () => {
      const r = await apercuImportAction(accountId, fichier.texte, reglages);
      if (r.ok) setApercu(r.valeur);
      else setMessage({ type: "erreur", texte: r.erreur });
    });
  }

  function importer() {
    if (!fichier || !reglages) return;
    demarrer(async () => {
      const r = await importerReleveAction(accountId, fichier.texte, reglages, fichier.nom);
      if (!r.ok) return setMessage({ type: "erreur", texte: r.erreur });
      setMessage({ type: "succes", texte: `${r.valeur.importees} opération(s) importée(s).` });
      setFichier(null);
      setReglages(null);
      setApercu(null);
    });
  }

  const colonnes = entetes.map((e, i) => (
    <option key={i} value={i}>
      {e || `Colonne ${i + 1}`}
    </option>
  ));

  return (
    <div className="space-y-4 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
      <div>
        <h2 className="text-sm font-medium">Importer un relevé CSV</h2>
        <p className="text-xs text-muted-foreground">
          Les opérations déjà présentes sont ignorées : réimporter un relevé ne crée pas de doublon.
        </p>
      </div>
      <input type="file" accept=".csv,text/csv,text/plain" onChange={choisir} className="block text-sm" aria-label="Relevé CSV" />

      {reglages && fichier && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            Date
            <select className={`${CHAMP} block w-full`} value={reglages.colDate} onChange={(e) => modifier({ colDate: Number(e.target.value) })}>
              {colonnes}
            </select>
          </label>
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
          <label className="space-y-1 text-xs text-muted-foreground">
            Libellé
            <select className={`${CHAMP} block w-full`} value={reglages.colLibelle} onChange={(e) => modifier({ colLibelle: Number(e.target.value) })}>
              {colonnes}
            </select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Montant
            <select
              className={`${CHAMP} block w-full`}
              value={reglages.montant.mode}
              onChange={(e) =>
                modifier({
                  montant: e.target.value === "signe" ? { mode: "signe", col: 0 } : { mode: "debitCredit", colDebit: 0, colCredit: 0 },
                })
              }
            >
              <option value="signe">Une colonne (montant signé)</option>
              <option value="debitCredit">Deux colonnes (débit / crédit)</option>
            </select>
          </label>
          {reglages.montant.mode === "signe" ? (
            <label className="space-y-1 text-xs text-muted-foreground">
              Colonne du montant
              <select className={`${CHAMP} block w-full`} value={reglages.montant.col} onChange={(e) => modifier({ montant: { mode: "signe", col: Number(e.target.value) } })}>
                {colonnes}
              </select>
            </label>
          ) : (
            <>
              <label className="space-y-1 text-xs text-muted-foreground">
                Colonne débit
                <select
                  className={`${CHAMP} block w-full`}
                  value={reglages.montant.colDebit}
                  onChange={(e) => reglages.montant.mode === "debitCredit" && modifier({ montant: { ...reglages.montant, colDebit: Number(e.target.value) } })}
                >
                  {colonnes}
                </select>
              </label>
              <label className="space-y-1 text-xs text-muted-foreground">
                Colonne crédit
                <select
                  className={`${CHAMP} block w-full`}
                  value={reglages.montant.colCredit}
                  onChange={(e) => reglages.montant.mode === "debitCredit" && modifier({ montant: { ...reglages.montant, colCredit: Number(e.target.value) } })}
                >
                  {colonnes}
                </select>
              </label>
            </>
          )}
          <label className="space-y-1 text-xs text-muted-foreground">
            Solde (facultatif)
            <select
              className={`${CHAMP} block w-full`}
              value={reglages.colSolde ?? ""}
              onChange={(e) => modifier({ colSolde: e.target.value === "" ? null : Number(e.target.value) })}
            >
              <option value="">Aucune</option>
              {colonnes}
            </select>
          </label>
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
          <label className="flex items-center gap-1.5 text-sm sm:col-span-2">
            <input type="checkbox" checked={reglages.inverserSigne} onChange={(e) => modifier({ inverserSigne: e.target.checked })} />
            Inverser le signe des montants
          </label>
          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={occupe}
              onClick={voirApercu}
              className="rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-50"
            >
              {occupe && !apercu ? "Analyse…" : "Voir l'aperçu"}
            </button>
          </div>
        </div>
      )}

      {apercu && (
        <div className="space-y-3">
          <p className="text-sm">
            {apercu.lues} ligne(s) lue(s) · <strong>{apercu.nbNouvelles} nouvelle(s)</strong> · {apercu.dejaPresentes} déjà présente(s) ·{" "}
            {apercu.illisibles.length} illisible(s)
            {apercu.solde && (
              <>
                {" "}
                · solde <Amount value={apercu.solde.valeur} /> au {formatDate(apercu.solde.date)}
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
          {apercu.nouvelles.length > 0 && (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">Date</th>
                  <th className="py-1 font-medium">Libellé</th>
                  <th className="py-1 text-right font-medium">Montant</th>
                  <th className="py-1 pl-2 font-medium">Catégorie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {apercu.nouvelles.map((o, i) => (
                  <tr key={i}>
                    <td className="py-1 pr-2 whitespace-nowrap">{formatDate(o.bookingDate)}</td>
                    <td className="py-1 pr-2">{o.label}</td>
                    <td className="py-1 text-right">
                      <Amount value={o.amount} />
                    </td>
                    <td className="py-1 pl-2 text-muted-foreground">{(o.categoryId && nomCategorie.get(o.categoryId)) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {apercu.nbNouvelles > apercu.nouvelles.length && (
            <p className="text-xs text-muted-foreground">… et {apercu.nbNouvelles - apercu.nouvelles.length} autre(s).</p>
          )}
          <button
            type="button"
            disabled={occupe || apercu.nbNouvelles === 0}
            onClick={importer}
            className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {occupe ? "Import…" : `Importer ${apercu.nbNouvelles} opération(s)`}
          </button>
        </div>
      )}

      {message && (
        <p role="status" className={`text-sm ${message.type === "erreur" ? "text-destructive" : "text-positif"}`}>
          {message.texte}
        </p>
      )}
    </div>
  );
}
