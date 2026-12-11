import type { AccountType } from "@/generated/prisma/client";

// Diversification (#48, étape 1) — logique pure. Des constats chiffrés, jamais
// de conseil d'achat ou de vente. Valeurs déjà pondérées par les quotes-parts
// de détention ; la garantie des dépôts, elle, porte sur le solde réel de
// chaque déposant (une SCI est un déposant distinct, garanti sur tout son solde).

export type Seuils = { ligne: number; bien: number; etablissement: number; immobilier: number; nonLiquide: number; garantie: number };
export const SEUILS_DEFAUT: Seuils = { ligne: 20, bien: 50, etablissement: 50, immobilier: 60, nonLiquide: 70, garantie: 100_000 };

export type EntreeDiversification = {
  comptes: {
    id: string;
    nom: string;
    etablissement: string;
    deposant: string;
    type: AccountType;
    valeur: number; // pondérée par la quote-part
    soldeReel: number; // non pondéré : base de la garantie des dépôts
    // position : ligne cotée (ISIN, crypto) ; faux pour la ligne unique d'un livret ou d'un compte.
    lignes: { nom: string; valeur: number; immobilier: boolean; position?: boolean }[];
  }[];
  biens: { nom: string; valeur: number }[];
  autres: { nom: string; valeur: number }[];
};

type Element = { nom: string; valeur: number };
export type Constat = { nom: string; valeur: number; part: number | null; depasse: boolean };

// Dépôts couverts par la garantie (100 000 € par déposant et par banque) ;
// Livret A, LDDS et LEP ont leur propre plafond de 100 000 €.
const DEPOTS_ORDINAIRES: AccountType[] = ["COMPTE_COURANT", "LIVRET_BANCAIRE", "CEL", "PEL", "COMPTE_COURANT_SOCIETE"];
const DEPOTS_REGLEMENTES: AccountType[] = ["LIVRET_A", "LDDS", "LEP"];

const arrondi = (n: number) => Math.round(n * 100) / 100;
const somme = (xs: Element[]) => xs.reduce((s, x) => s + x.valeur, 0);
const plusGros = (xs: Element[]) => xs.reduce<Element | null>((m, x) => (!m || x.valeur > m.valeur ? x : m), null);

export function analyserDiversification(e: EntreeDiversification, seuils: Seuils) {
  const total = arrondi(somme(e.comptes) + somme(e.biens) + somme(e.autres));
  const part = (v: number) => (total > 0 ? arrondi((v / total) * 100) : null);
  const constat = (x: Element | null, seuil: number): Constat | null => {
    if (!x) return null;
    const p = part(x.valeur);
    return { nom: x.nom, valeur: arrondi(x.valeur), part: p, depasse: p !== null && p > seuil };
  };
  const bloc = (detail: Element[], seuil: number) => {
    const valeur = arrondi(somme(detail));
    const p = part(valeur);
    return { valeur, part: p, depasse: p !== null && p > seuil, detail };
  };

  const lignes = e.comptes.flatMap((c) => c.lignes);
  const parEtablissement = new Map<string, number>();
  for (const c of e.comptes) parEtablissement.set(c.etablissement, (parEtablissement.get(c.etablissement) ?? 0) + c.valeur);

  const depots = new Map<string, { deposant: string; etablissement: string; ordinaires: number; reglementes: number; comptes: Element[] }>();
  for (const c of e.comptes) {
    const reglemente = DEPOTS_REGLEMENTES.includes(c.type);
    if (!reglemente && !DEPOTS_ORDINAIRES.includes(c.type)) continue;
    const cle = `${c.deposant}\u0000${c.etablissement}`;
    const d = depots.get(cle) ?? { deposant: c.deposant, etablissement: c.etablissement, ordinaires: 0, reglementes: 0, comptes: [] };
    if (reglemente) d.reglementes += c.soldeReel;
    else d.ordinaires += c.soldeReel;
    d.comptes.push({ nom: c.nom, valeur: c.soldeReel });
    depots.set(cle, d);
  }

  const immobilierEnCompte = lignes.filter((l) => l.immobilier);
  return {
    total,
    plusGrosseLigne: constat(plusGros(lignes.filter((l) => l.position !== false)), seuils.ligne),
    plusGrosBien: constat(plusGros(e.biens), seuils.bien),
    etablissements: [...parEtablissement]
      .map(([nom, valeur]) => constat({ nom, valeur }, seuils.etablissement)!)
      .sort((a, b) => b.valeur - a.valeur),
    immobilier: bloc([...e.biens, ...immobilierEnCompte], seuils.immobilier),
    nonLiquide: bloc([...e.biens, ...e.autres, ...immobilierEnCompte], seuils.nonLiquide),
    depots: [...depots.values()]
      .map((d) => ({
        ...d,
        ordinaires: arrondi(d.ordinaires),
        reglementes: arrondi(d.reglementes),
        depasse: d.ordinaires > seuils.garantie || d.reglementes > seuils.garantie,
      }))
      .sort((a, b) => b.ordinaires + b.reglementes - (a.ordinaires + a.reglementes)),
  };
}

export type Diversification = ReturnType<typeof analyserDiversification>;
