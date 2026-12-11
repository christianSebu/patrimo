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
