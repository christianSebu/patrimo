// Frais bancaires (#61) : règles par défaut (seed), sous-catégories de
// « Frais bancaires ». Motifs précis : un « FRAIS » ou « COTISATION » seul
// attraperait aussi des frais de port ou une cotisation d'association.
// Le plus prioritaire d'abord : l'étranger avant les commissions génériques.
export const REGLES_FRAIS_BANCAIRES: { pattern: string; categoryName: string; priority: number }[] = [
  {
    pattern: "(FRAIS|COMMISSION)( SUR)? (PAIEMENT|RETRAIT|OPERATION|OPE)[A-Z ]*(HORS ZONE|ETRANGER|DEVISE)|FRAIS HORS ZONE EURO|COMMISSION (DE )?CHANGE",
    categoryName: "Frais à l'étranger",
    priority: 20,
  },
  { pattern: String.raw`\bAGIOS\b|INT(ERETS|\.)? DEBITEURS`, categoryName: "Agios", priority: 15 },
  {
    pattern: String.raw`\bCOTIS(ATION)? (CARTE|OFFRE|EUROCOMPTE|PACK|FORFAIT|COMPTE|MENSUELLE)|\bF COTIS\b|FRAIS OFFRE|COTISATION (VISA|MASTERCARD|CB)`,
    categoryName: "Cotisations bancaires",
    priority: 12,
  },
  {
    pattern: "COMMISSION D.INTERVENTION|COMMISSION|FRAIS (DE )?(REJET|OPPOSITION|LETTRE|IRREGULARITE|DOSSIER)|FRAIS (DE )?TENUE (DE )?COMPTE",
    categoryName: "Commissions bancaires",
    priority: 10,
  },
];

type OperationFrais = { date: Date; montant: number; type: string; etablissement: string };
type Ligne = { nom: string; valeur: number };

const arrondi = (n: number) => Math.round(n * 100) / 100;

// Coût de l'année (montants positifs) : un remboursement de la banque vient en
// déduction ; une banque ou un type dont le net est nul n'apparaît pas.
export function resumeFraisBancaires(ops: OperationFrais[], annee: number) {
  const de = (a: number) => ops.filter((o) => o.date.getUTCFullYear() === a);
  const cout = (l: OperationFrais[]) => arrondi(l.reduce((s, o) => s - o.montant, 0));
  const repartir = (l: OperationFrais[], cle: (o: OperationFrais) => string): Ligne[] => {
    const m = new Map<string, number>();
    for (const o of l) m.set(cle(o), (m.get(cle(o)) ?? 0) - o.montant);
    return [...m].map(([nom, v]) => ({ nom, valeur: arrondi(v) })).filter((x) => x.valeur > 0).sort((a, b) => b.valeur - a.valeur);
  };
  const cetteAnnee = de(annee);
  return {
    total: cout(cetteAnnee),
    precedent: cout(de(annee - 1)),
    parEtablissement: repartir(cetteAnnee, (o) => o.etablissement),
    parType: repartir(cetteAnnee, (o) => o.type),
  };
}
