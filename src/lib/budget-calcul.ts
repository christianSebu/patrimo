import type { CategoryType } from "@/generated/prisma/client";

// Logique pure du module Budget (issue #30) : aucune requête ici, tout est
// testé dans budget-calcul.test.ts. Page Budget et tableau de bord s'en servent.

export type TransactionBudget = { amount: number; type: CategoryType; categoryId: string; categorie: string };

export type LigneCategorie = { categoryId: string; categoryName: string; value: number };

export type AgregatBudget = {
  revenus: number;
  depenses: number;
  epargne: number;
  parCategorie: LigneCategorie[];
};

const arrondi = (n: number) => Math.round(n * 100) / 100;

// 1er jour du mois en cours (calendrier de Paris), à minuit UTC : c'est la
// forme des dates de transaction en base (colonne date, sans heure). Un
// minuit heure de Paris (30/11 23 h UTC) était tronqué en « 30/11 » côté
// base mais pas en mémoire — budget et santé ne voyaient pas le même mois.
export function debutDuMois(d: Date): Date {
  const jour = jourParis(d);
  return new Date(Date.UTC(jour.getUTCFullYear(), jour.getUTCMonth(), 1));
}

// Jour du calendrier de Paris, à minuit UTC — date des relevés de solde
// (colonne date) : identique que le code tourne sur un PC à Paris ou sur
// Vercel en UTC, la base étant partagée par les deux (audit n° 3).
export function jourParis(d: Date): Date {
  const [annee, mois, jour] = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d)
    .split("-")
    .map(Number);
  return new Date(Date.UTC(annee, mois - 1, jour));
}

const ajouterMois = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));

// Un salaire versé à partir du 25 paie le mois suivant (« REMUNERATION
// DECEMBRE » versée le 30/11) : il compte dans le budget de ce mois-là.
// shortcut: repéré par le nom de catégorie « Salaire », à revoir si elle est renommée.
export const CATEGORIE_SALAIRE = "Salaire";
export const JOUR_SALAIRE_ANTICIPE = 25;

// Date à laquelle une transaction compte dans le budget (sa date de valeur,
// sauf salaire anticipé : 1er du mois suivant).
export function dateBudgetaire(bookingDate: Date, categorie: string | null | undefined): Date {
  if (categorie !== CATEGORIE_SALAIRE || bookingDate.getUTCDate() < JOUR_SALAIRE_ANTICIPE) return bookingDate;
  return new Date(Date.UTC(bookingDate.getUTCFullYear(), bookingDate.getUTCMonth() + 1, 1));
}

// Marge à ajouter avant le début d'une période pour récupérer les salaires anticipés.
export const MARGE_SALAIRE_ANTICIPE_MS = 7 * 86_400_000;

export const TYPES_PERIODE = ["mois", "3mois", "annee"] as const;
export type TypePeriode = (typeof TYPES_PERIODE)[number];

export type Periode = {
  type: TypePeriode;
  mois: Date; // mois choisi (1er du mois, minuit UTC)
  debut: Date; // inclus
  fin: Date; // exclu
  nbMois: number;
  precedente: { debut: Date; fin: Date };
};

// Période affichée par la page Budget (issue #26) : le mois choisi, les 3
// mois glissants qui finissent par lui, ou son année civile — et la période
// de même durée juste avant, pour la comparaison. `moisParam` = "AAAA-MM",
// invalide ou absent → mois en cours.
export function periodeBudget(moisParam: string | undefined, type: TypePeriode, maintenant = new Date()): Periode {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(moisParam ?? "");
  const mois = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)) : debutDuMois(maintenant);
  const fin = type === "annee" ? new Date(Date.UTC(mois.getUTCFullYear() + 1, 0, 1)) : ajouterMois(mois, 1);
  const nbMois = type === "mois" ? 1 : type === "3mois" ? 3 : 12;
  const debut = ajouterMois(fin, -nbMois);
  return { type, mois, debut, fin, nbMois, precedente: { debut: ajouterMois(debut, -nbMois), fin: debut } };
}

export function moisVersParam(mois: Date): string {
  return `${mois.getUTCFullYear()}-${String(mois.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function moisDecale(mois: Date, n: number): Date {
  return ajouterMois(mois, n);
}

// Seul calcul des revenus/dépenses/épargne (issues #23, #28). Montants
// signés : un remboursement (+30 € en « Loisirs ») vient en déduction de la
// dépense de sa catégorie. Une catégorie dont le net est ≤ 0 n'apparaît pas
// dans la répartition. Regroupé par identifiant de catégorie, jamais par nom
// (#30). Un versement catégorisé ÉPARGNE (PEA, assurance-vie…) n'est pas une
// dépense : il est totalisé à part. TRANSFERT n'est compté nulle part.
export function agregerBudget(transactions: TransactionBudget[]): AgregatBudget {
  let revenus = 0;
  let epargne = 0;
  const parCategorie = new Map<string, LigneCategorie>();
  for (const t of transactions) {
    if (t.type === "REVENU") revenus += t.amount;
    else if (t.type === "EPARGNE") epargne -= t.amount;
    else if (t.type === "DEPENSE") {
      const ligne = parCategorie.get(t.categoryId) ?? { categoryId: t.categoryId, categoryName: t.categorie, value: 0 };
      ligne.value -= t.amount;
      parCategorie.set(t.categoryId, ligne);
    }
  }
  const lignes = [...parCategorie.values()];
  return {
    revenus: arrondi(revenus),
    depenses: arrondi(lignes.reduce((s, l) => s + l.value, 0)),
    epargne: arrondi(epargne),
    parCategorie: lignes
      .map((l) => ({ ...l, value: arrondi(l.value) }))
      .filter((l) => l.value > 0)
      .sort((a, b) => b.value - a.value),
  };
}

// Deux taux, comme Finary (#28) : ce qui a vraiment été mis de côté, et ce
// qui aurait pu l'être (l'excédent de trésorerie). null sans revenus.
export function tauxEpargne(a: Pick<AgregatBudget, "revenus" | "depenses" | "epargne">) {
  if (a.revenus <= 0) return { reel: null, possible: null };
  return {
    reel: arrondi((a.epargne / a.revenus) * 100),
    possible: arrondi(((a.revenus - a.depenses) / a.revenus) * 100),
  };
}

// Écart avec la période précédente (#26) : en euros, et en % si la base n'est pas nulle.
export function ecart(actuel: number, precedent: number) {
  return { montant: arrondi(actuel - precedent), pourcent: precedent !== 0 ? arrondi(((actuel - precedent) / Math.abs(precedent)) * 100) : null };
}

// Plafond par catégorie (#27) : alerte à 80 %, dépassement au-delà de 100 %.
export function etatPlafond(depense: number, plafond: number) {
  const ratio = plafond > 0 ? depense / plafond : depense > 0 ? Infinity : 0;
  return {
    reste: arrondi(plafond - depense),
    ratio,
    etat: ratio > 1 ? ("depasse" as const) : ratio >= 0.8 ? ("alerte" as const) : ("ok" as const),
  };
}
