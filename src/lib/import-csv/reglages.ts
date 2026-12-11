import { detecterSeparateur, lireCsv } from "./csv";

// Réglages de correspondance d'un relevé CSV (#37), devinés puis corrigeables
// à la main, et mémorisés par compte.
export type FormatDate = "JJ/MM/AAAA" | "JJ/MM/AA" | "AAAA-MM-JJ" | "JJ.MM.AAAA" | "JJ-MM-AAAA";
export const FORMATS_DATE: FormatDate[] = ["JJ/MM/AAAA", "JJ/MM/AA", "AAAA-MM-JJ", "JJ.MM.AAAA", "JJ-MM-AAAA"];

export type Reglages = {
  separateur: string;
  lignesIgnorees: number; // lignes avant l'en-tête
  colDate: number;
  colLibelle: number;
  montant: { mode: "signe"; col: number } | { mode: "debitCredit"; colDebit: number; colCredit: number };
  colSolde: number | null;
  formatDate: FormatDate;
  inverserSigne: boolean;
};

const MOTIFS: Record<FormatDate, RegExp> = {
  "JJ/MM/AAAA": /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
  "JJ/MM/AA": /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/,
  "AAAA-MM-JJ": /^(\d{4})-(\d{1,2})-(\d{1,2})/,
  "JJ.MM.AAAA": /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/,
  "JJ-MM-AAAA": /^(\d{1,2})-(\d{1,2})-(\d{4})$/,
};

// Minuit UTC ; null si la valeur ne suit pas le format ou n'existe pas (31/02).
export function lireDate(valeur: string, format: FormatDate): Date | null {
  const m = valeur.trim().match(MOTIFS[format]);
  if (!m) return null;
  const [a, b, c] = m.slice(1).map(Number);
  const [annee, mois, jour] = format === "AAAA-MM-JJ" ? [a, b, c] : [format === "JJ/MM/AA" ? 2000 + c : c, b, a];
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  return date.getUTCMonth() === mois - 1 && date.getUTCDate() === jour ? date : null;
}

// « 1 234,56 € », « -1,234.56 », « +12 » ; null si vide ou illisible. Avec un
// seul signe de ponctuation, il est décimal (relevés français : « 12,5 »).
export function lireMontant(valeur: string): number | null {
  let v = valeur.replace(/[\s  €]/g, "");
  if (!v) return null;
  const virgule = v.lastIndexOf(",");
  const point = v.lastIndexOf(".");
  if (virgule >= 0 && point >= 0) {
    v = virgule > point ? v.replace(/\./g, "").replace(",", ".") : v.replace(/,/g, "");
  } else {
    v = v.replace(",", ".");
  }
  return /^[+-]?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
}

export const normaliser = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function colonne(entetes: string[], candidats: string[], prefixe?: string): number {
  const n = entetes.map(normaliser);
  for (const c of candidats) {
    const i = n.indexOf(c);
    if (i >= 0) return i;
  }
  return prefixe ? n.findIndex((e) => e.startsWith(prefixe)) : -1;
}

// En-tête : première ligne au nombre de champs le plus fréquent, avec au
// moins deux cellules remplies (les banques ajoutent des lignes de
// présentation avant le tableau, parfois complétées de séparateurs vides).
// Partagé avec l'import des positions (#50).
export function trouverEntete(texte: string) {
  const separateur = detecterSeparateur(texte);
  const lignes = lireCsv(texte, separateur);
  const frequences = new Map<number, number>();
  for (const l of lignes) if (l.length >= 3) frequences.set(l.length, (frequences.get(l.length) ?? 0) + 1);
  const largeur = [...frequences].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const lignesIgnorees = Math.max(0, lignes.findIndex((l) => l.length === largeur && l.filter((c) => c.trim()).length >= 2));
  return { separateur, lignesIgnorees, entetes: lignes[lignesIgnorees] ?? [], donnees: lignes.slice(lignesIgnorees + 1) };
}

export function detecterReglages(texte: string): { reglages: Reglages; entetes: string[] } {
  const { separateur, lignesIgnorees, entetes, donnees } = trouverEntete(texte);

  const colDate = Math.max(0, colonne(entetes, ["date", "date operation", "date comptable", "booking date", "date de l'operation"], "date"));
  const colLibelle = Math.max(0, colonne(entetes, ["libelle", "description", "label", "operation", "details", "libelle operation"], "libelle"));
  const colMontant = colonne(entetes, ["montant", "amount", "montant eur", "montant (eur)"], "montant");
  const colDebit = colonne(entetes, ["debit"], "debit");
  const colCredit = colonne(entetes, ["credit"], "credit");
  const colSolde = colonne(entetes, ["solde", "balance"], "solde");

  const montant: Reglages["montant"] =
    colMontant < 0 && colDebit >= 0 && colCredit >= 0
      ? { mode: "debitCredit", colDebit, colCredit }
      : { mode: "signe", col: colMontant >= 0 ? colMontant : Math.min(2, Math.max(0, entetes.length - 1)) };

  // Le format qui lit le plus de dates de la colonne (une ligne de total en
  // bas de relevé ne doit pas tout faire échouer).
  const valeurs = donnees.map((l) => l[colDate] ?? "").filter(Boolean);
  const lues = (f: FormatDate) => valeurs.filter((v) => lireDate(v, f)).length;
  const formatDate = FORMATS_DATE.reduce((meilleur, f) => (lues(f) > lues(meilleur) ? f : meilleur), FORMATS_DATE[0]);

  return {
    reglages: { separateur, lignesIgnorees, colDate, colLibelle, montant, colSolde: colSolde >= 0 ? colSolde : null, formatDate, inverserSigne: false },
    entetes,
  };
}

const colonneValide = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 200;

// Réglages reçus du navigateur (Server Action) : forme vérifiée, sinon null.
export function validerReglages(x: unknown): Reglages | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const m = r.montant as Record<string, unknown> | undefined;
  const montant: Reglages["montant"] | null =
    m?.mode === "signe" && colonneValide(m.col)
      ? { mode: "signe", col: m.col }
      : m?.mode === "debitCredit" && colonneValide(m.colDebit) && colonneValide(m.colCredit)
        ? { mode: "debitCredit", colDebit: m.colDebit, colCredit: m.colCredit }
        : null;
  if (
    !montant ||
    ![";", ",", "\t"].includes(r.separateur as string) ||
    !colonneValide(r.lignesIgnorees) ||
    !colonneValide(r.colDate) ||
    !colonneValide(r.colLibelle) ||
    !(r.colSolde === null || colonneValide(r.colSolde)) ||
    !FORMATS_DATE.includes(r.formatDate as FormatDate) ||
    typeof r.inverserSigne !== "boolean"
  ) {
    return null;
  }
  return {
    separateur: r.separateur as string,
    lignesIgnorees: r.lignesIgnorees,
    colDate: r.colDate,
    colLibelle: r.colLibelle,
    montant,
    colSolde: r.colSolde as number | null,
    formatDate: r.formatDate as FormatDate,
    inverserSigne: r.inverserSigne,
  };
}
