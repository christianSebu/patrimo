import type { Prisma } from "@/generated/prisma/client";

// Participations dans les sociétés : qui détient quoi (l'utilisateur, détenteur
// Personnel, ou une autre de ses sociétés), et la part réelle de l'utilisateur
// dans chaque société, en suivant les détentions en cascade. Module pur.
export type Participation = { societeId: string; detenteurId: string; pourcentage: number };

// Part réelle (0 à 1). Sans associé saisi, une société compte à 100 % ; ce qui
// manque pour atteindre 100 % appartient à des associés extérieurs.
export function partsReelles(societeIds: string[], participations: Participation[], personnelId: string): Map<string, number> {
  const parts = new Map<string, number>([[personnelId, 1]]);
  const part = (id: string): number => {
    const connue = parts.get(id);
    if (connue !== undefined) return connue;
    const recues = participations.filter((p) => p.societeId === id);
    // Pas de boucle possible : verifierParticipation les refuse à la saisie.
    const valeur = recues.length === 0 ? 1 : recues.reduce((s, p) => s + (p.pourcentage / 100) * part(p.detenteurId), 0);
    parts.set(id, valeur);
    return valeur;
  };
  for (const id of societeIds) part(id);
  return parts;
}

// Message d'erreur, ou null si la participation peut être enregistrée (elle
// remplace celle du même couple société / détenteur).
export function verifierParticipation(nouvelle: Participation, existantes: Participation[], personnelId: string): string | null {
  const { societeId, detenteurId, pourcentage } = nouvelle;
  if (societeId === personnelId) return "Seule une société peut avoir des associés.";
  if (societeId === detenteurId) return "Une société ne peut pas se détenir elle-même.";
  if (!(pourcentage > 0 && pourcentage <= 100)) return "Le pourcentage doit être compris entre 0 et 100 %.";
  const autres = existantes.filter((p) => !(p.societeId === societeId && p.detenteurId === detenteurId));
  const total = autres.filter((p) => p.societeId === societeId).reduce((s, p) => s + p.pourcentage, 0) + pourcentage;
  if (total > 100 + 1e-9) return `Le total des associés dépasserait 100 % (${Math.round(total * 100) / 100} %).`;
  // Boucle : la société détient-elle déjà, directement ou en cascade, son nouveau détenteur ?
  const aVoir = [detenteurId];
  const vus = new Set<string>();
  while (aVoir.length) {
    const id = aVoir.pop()!;
    if (id === societeId) return "Boucle de détention : cette société détient déjà ce détenteur.";
    if (vus.has(id)) continue;
    vus.add(id);
    for (const p of autres) if (p.societeId === id) aVoir.push(p.detenteurId);
  }
  return null;
}

type Montant = Prisma.Decimal;
type Chargement = {
  accounts: { ownerId: string; balanceSnapshots: { balance: Montant }[]; holdings: { totalValue: Montant }[] }[];
  loans: { ownerId: string; initialAmount: Montant; schedules: { remainingAfter: Montant }[] }[];
  properties: { ownerId: string; valuations: { value: Montant }[] }[];
  otherAssets: { ownerId: string; valuations: { value: Montant }[] }[];
};

// Patrimoine chargé, chaque montant ramené à la part réelle de son détenteur
// (absent de la carte = 1). Les dates et les autres champs sont inchangés.
export function pondererPatrimoine<T extends Chargement>(data: T, parts: Map<string, number>): T {
  const fois = (m: Montant, part: number) => (part === 1 ? m : m.mul(part));
  const p = (ownerId: string) => parts.get(ownerId) ?? 1;
  return {
    ...data,
    accounts: data.accounts.map((a) => ({
      ...a,
      balanceSnapshots: a.balanceSnapshots.map((s) => ({ ...s, balance: fois(s.balance, p(a.ownerId)) })),
      holdings: a.holdings.map((h) => ({ ...h, totalValue: fois(h.totalValue, p(a.ownerId)) })),
    })),
    loans: data.loans.map((l) => ({
      ...l,
      initialAmount: fois(l.initialAmount, p(l.ownerId)),
      schedules: l.schedules.map((s) => ({ ...s, remainingAfter: fois(s.remainingAfter, p(l.ownerId)) })),
    })),
    properties: data.properties.map((b) => ({ ...b, valuations: b.valuations.map((v) => ({ ...v, value: fois(v.value, p(b.ownerId)) })) })),
    otherAssets: data.otherAssets.map((b) => ({ ...b, valuations: b.valuations.map((v) => ({ ...v, value: fois(v.value, p(b.ownerId)) })) })),
  };
}
