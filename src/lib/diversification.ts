import type { AccountType } from "@/generated/prisma/client";
import { paysIsin } from "@/lib/prices/composition";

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

// ---------------------------------------------------------------------------
// Étape 2 : répartition géographique et sectorielle des placements cotés,
// en regardant à l'intérieur des ETF et des fonds (composition Boursorama).

export type CompositionConnue = { statut: "fonds" | "action" | "introuvable"; pays: { nom: string; part: number }[]; secteurs: { nom: string; part: number }[] };
export type Position = { nom: string; isin: string | null; valeur: number; crypto: boolean };

export const NON_RENSEIGNE = "Non renseigné";
const AUTRES_PAYS = "Autres pays";
const AUTRES_SECTEURS = "Autres secteurs";
// Ordre d'affichage : catégories réelles par montant, puis « Autres… », puis « Non renseigné ».
const RANG: Record<string, number> = { [AUTRES_PAYS]: 1, [AUTRES_SECTEURS]: 1, [NON_RENSEIGNE]: 2 };

export function repartitionPlacements(positions: Position[], compositions: Map<string, CompositionConnue>) {
  const pays = new Map<string, number>();
  const secteurs = new Map<string, number>();
  const ajouter = (m: Map<string, number>, nom: string, v: number) => v > 0 && m.set(nom, (m.get(nom) ?? 0) + v);
  // Parts détaillées, et le reste du fonds dans « Autres… » (jamais réparti au prorata).
  const eclater = (m: Map<string, number>, parts: { nom: string; part: number }[], valeur: number, autres: string) => {
    if (parts.length === 0) return ajouter(m, NON_RENSEIGNE, valeur);
    for (const p of parts) ajouter(m, p.nom, (valeur * p.part) / 100);
    ajouter(m, autres, valeur * (1 - parts.reduce((s, p) => s + p.part, 0) / 100));
  };

  const nonRenseignes: { nom: string; valeur: number }[] = [];
  for (const p of positions) {
    if (p.valeur <= 0) continue;
    if (p.crypto) {
      ajouter(pays, "Crypto (sans pays)", p.valeur);
      ajouter(secteurs, "Crypto", p.valeur);
      continue;
    }
    const c = p.isin ? compositions.get(p.isin) : undefined;
    if (c?.statut === "fonds") {
      eclater(pays, c.pays, p.valeur, AUTRES_PAYS);
      eclater(secteurs, c.secteurs, p.valeur, AUTRES_SECTEURS);
    } else if (c?.statut === "action" && p.isin && paysIsin(p.isin)) {
      ajouter(pays, paysIsin(p.isin)!, p.valeur);
      ajouter(secteurs, NON_RENSEIGNE, p.valeur);
    } else {
      ajouter(pays, NON_RENSEIGNE, p.valeur);
      ajouter(secteurs, NON_RENSEIGNE, p.valeur);
      nonRenseignes.push({ nom: p.nom, valeur: arrondi(p.valeur) });
    }
  }

  const total = arrondi(positions.reduce((s, p) => s + Math.max(p.valeur, 0), 0));
  const liste = (m: Map<string, number>) =>
    [...m]
      .map(([nom, v]) => ({ nom, valeur: arrondi(v), part: total > 0 ? arrondi((v / total) * 100) : null }))
      .filter((x) => x.valeur > 0)
      .sort((a, b) => (RANG[a.nom] ?? 0) - (RANG[b.nom] ?? 0) || b.valeur - a.valeur);
  return { total, pays: liste(pays), secteurs: liste(secteurs), nonRenseignes };
}

export type RepartitionPlacements = ReturnType<typeof repartitionPlacements>;
