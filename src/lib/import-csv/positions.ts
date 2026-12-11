import type { AssetBucket } from "@/generated/prisma/client";
import { lireCsv } from "./csv";
import { colonne, FORMATS_DATE, lireDate, lireMontant, normaliser, trouverEntete, type FormatDate } from "./reglages";

// Import CSV des positions d'un PEA, CTO, assurance-vie ou PER (#50).
// Logique pure : détection des colonnes, lecture des lignes, rapprochement
// avec les positions existantes et plan d'import (avec l'état d'avant, pour
// l'annulation).

export type ReglagesPositions = {
  separateur: string;
  lignesIgnorees: number;
  colLibelle: number;
  colIsin: number | null;
  colQuantite: number | null;
  colCours: number | null;
  colValeur: number | null;
  colPru: number | null;
  colDate: number | null;
  formatDate: FormatDate;
};

export type PositionLue = {
  libelle: string;
  isin: string | null;
  quantite: number | null;
  cours: number | null;
  pru: number | null;
  valeur: number;
  date: Date | null;
};

export type PositionExistante = {
  id: string;
  isin: string | null;
  label: string;
  quantity: number | null;
  unitValue: number | null;
  averageCost: number | null;
  totalValue: number;
};

const ISIN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const auCentime = (n: number) => Math.round(Number((n * 100).toPrecision(12))) / 100;
const ou = (i: number) => (i >= 0 ? i : null);

export function detecterReglagesPositions(texte: string): { reglages: ReglagesPositions; entetes: string[] } {
  const { separateur, lignesIgnorees, entetes, donnees } = trouverEntete(texte);
  const col = (candidats: string[], prefixe?: string) => ou(colonne(entetes, candidats, prefixe));
  const colDate = col(["date", "date de valorisation", "date valeur"], "date");
  const valeurs = colDate === null ? [] : donnees.map((l) => l[colDate] ?? "").filter(Boolean);
  const lues = (f: FormatDate) => valeurs.filter((v) => lireDate(v, f)).length;
  return {
    reglages: {
      separateur,
      lignesIgnorees,
      colLibelle: col(["libelle", "nom", "support", "designation", "instrument", "produit", "name", "titre"], "libelle") ?? 0,
      colIsin: col(["code isin", "isin", "code"], "isin"),
      colQuantite: col(["quantite", "qte", "quantity", "nombre de parts", "nb parts", "parts", "nombre"], "quantit"),
      colCours: col(["cours", "dernier cours", "prix", "valeur liquidative", "vl", "price"], "cours"),
      colValeur: col(["valorisation", "montant", "valeur totale", "total", "valeur", "market value"], "valori"),
      colPru: col(["pru", "prix de revient", "prix de revient unitaire", "pam", "prix moyen", "cout moyen", "prix d'achat"], "prix de revient"),
      colDate,
      formatDate: FORMATS_DATE.reduce((m, f) => (lues(f) > lues(m) ? f : m), FORMATS_DATE[0]),
    },
    entetes,
  };
}

const colonneValide = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 200;
const colonneFacultative = (v: unknown) => v === null || colonneValide(v);

// Réglages reçus du navigateur (Server Action) : forme vérifiée, sinon null.
export function validerReglagesPositions(x: unknown): ReglagesPositions | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const ok =
    [";", ",", "\t"].includes(r.separateur as string) &&
    colonneValide(r.lignesIgnorees) &&
    colonneValide(r.colLibelle) &&
    ["colIsin", "colQuantite", "colCours", "colValeur", "colPru", "colDate"].every((k) => colonneFacultative(r[k])) &&
    FORMATS_DATE.includes(r.formatDate as FormatDate) &&
    (r.colCours !== null || r.colValeur !== null);
  return ok ? (r as unknown as ReglagesPositions) : null;
}

export function convertirPositions(texte: string, r: ReglagesPositions): { positions: PositionLue[]; illisibles: { ligne: number; raison: string }[] } {
  const positions: PositionLue[] = [];
  const illisibles: { ligne: number; raison: string }[] = [];
  const nombre = (champs: string[], c: number | null) => (c === null ? null : lireMontant(champs[c] ?? ""));
  lireCsv(texte, r.separateur).forEach((champs, i) => {
    if (i <= r.lignesIgnorees || champs.every((c) => c.trim() === "")) return;
    const ligne = i + 1;
    const libelle = (champs[r.colLibelle] ?? "").trim();
    if (/^total\b/i.test(libelle)) return; // ligne de total en bas d'export
    if (!libelle) return void illisibles.push({ ligne, raison: "libellé vide" });
    const isinBrut = r.colIsin === null ? "" : (champs[r.colIsin] ?? "").trim().toUpperCase();
    const quantite = nombre(champs, r.colQuantite);
    let cours = nombre(champs, r.colCours);
    const pruLu = nombre(champs, r.colPru);
    let valeur = nombre(champs, r.colValeur);
    if (quantite !== null && cours !== null) valeur = auCentime(quantite * cours);
    if (valeur === null) return void illisibles.push({ ligne, raison: "ni cours ni valeur lisibles" });
    if (cours === null && quantite) cours = Math.round((valeur / quantite) * 1e6) / 1e6;
    positions.push({
      libelle,
      isin: ISIN.test(isinBrut) ? isinBrut : null,
      quantite,
      cours,
      pru: pruLu !== null && pruLu > 0 ? pruLu : null,
      valeur: auCentime(valeur),
      date: r.colDate === null ? null : lireDate(champs[r.colDate] ?? "", r.formatDate),
    });
  });
  return { positions, illisibles };
}

// Classe d'actifs devinée d'après le libellé ; AUTRE si rien ne ressort.
export function classeDe(libelle: string): AssetBucket {
  const l = normaliser(libelle);
  if (/fonds? (en )?euros?|\beuro (garanti|general)/.test(l)) return "FONDS_EURO";
  if (/\bscpi\b|\bopci\b|\bsci\b|immobili|pierre/.test(l)) return "IMMOBILIER";
  if (/monetaire|tresorerie|\bcash\b|liquidit/.test(l)) return "LIQUIDITES";
  if (/oblig|\bbond|\btaux\b|credit/.test(l)) return "OBLIGATIONS";
  if (/msci|s&p|stoxx|nasdaq|\bcac\b|world|monde|equity|actions|\betf\b|small|large cap|emerging|emergents/.test(l)) return "ACTIONS";
  return "AUTRE";
}

const cleLibelle = (s: string) => normaliser(s).replace(/\s+/g, " ");

export type PlanImport = {
  creer: { label: string; isin: string | null; quantity: number | null; unitValue: number | null; averageCost: number | null; totalValue: number; classe: AssetBucket }[];
  maj: { id: string; data: { isin: string | null; quantity: number | null; unitValue: number | null; averageCost: number | null; totalValue: number } }[];
  retirer: string[];
  doublons: string[]; // libellés présents deux fois dans le fichier, seconde ligne ignorée
  avant: PositionExistante[]; // état des positions modifiées ou retirées, pour l'annulation
};

// Rapprochement par ISIN, sinon par libellé normalisé. Un PRU absent du
// fichier ne remplace jamais celui saisi à la main.
export function planImport(existantes: PositionExistante[], positions: PositionLue[], { retirerAbsentes }: { retirerAbsentes: boolean }): PlanImport {
  const plan: PlanImport = { creer: [], maj: [], retirer: [], doublons: [], avant: [] };
  const vues = new Set<string>();
  for (const p of positions) {
    const cle = p.isin ? `isin:${p.isin}` : `lib:${cleLibelle(p.libelle)}`;
    if (vues.has(cle)) {
      plan.doublons.push(p.libelle);
      continue;
    }
    vues.add(cle);
    const e =
      (p.isin ? existantes.find((x) => x.isin === p.isin) : undefined) ??
      existantes.find((x) => cleLibelle(x.label) === cleLibelle(p.libelle) && (!p.isin || !x.isin));
    if (e) {
      if (plan.maj.some((m) => m.id === e.id)) continue;
      plan.maj.push({
        id: e.id,
        data: { isin: p.isin ?? e.isin, quantity: p.quantite, unitValue: p.cours, averageCost: p.pru ?? e.averageCost, totalValue: p.valeur },
      });
      plan.avant.push(e);
    } else {
      plan.creer.push({ label: p.libelle, isin: p.isin, quantity: p.quantite, unitValue: p.cours, averageCost: p.pru, totalValue: p.valeur, classe: classeDe(p.libelle) });
    }
  }
  if (retirerAbsentes) {
    for (const e of existantes) {
      if (plan.maj.some((m) => m.id === e.id)) continue;
      plan.retirer.push(e.id);
      plan.avant.push(e);
    }
  }
  return plan;
}
