// Détection des abonnements et dépenses récurrentes (issue #31) — logique
// pure, testée dans recurrents.test.ts. Le regroupement par commerçant
// (clé sans dates, numéros ni mois) est fourni par l'appelant.

export type DepenseObservee = { cle: string; libelle: string; montant: number; date: Date; categorie: string | null };

export type Recurrent = {
  cle: string;
  libelle: string; // dernier libellé vu
  categorie: string | null;
  frequence: "mensuel" | "annuel";
  montant: number; // montant habituel (médiane des 3 derniers), positif
  mensuel: number; // équivalent par mois (annuel ÷ 12)
  occurrences: number;
  derniere: Date;
  prochaine: Date;
};

const JOUR = 86_400_000;
const arrondi = (n: number) => Math.round(n * 100) / 100;
const mediane = (v: number[]) => {
  const t = [...v].sort((a, b) => a - b);
  const m = Math.floor(t.length / 2);
  return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2;
};

const FREQUENCES = [
  { frequence: "mensuel" as const, min: 25, max: 35, minOccurrences: 3, actifJours: 45, parMois: 1, pasMois: 1 },
  { frequence: "annuel" as const, min: 350, max: 380, minOccurrences: 2, actifJours: 400, parMois: 1 / 12, pasMois: 12 },
];

// Même jour n mois plus tard (30/11 → 30/12), ramené au dernier jour si le mois est plus court (31/01 → 28/02).
function plusMois(d: Date, n: number): Date {
  const dernierJour = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, Math.min(d.getUTCDate(), dernierJour)));
}

export function detecterRecurrents(depenses: DepenseObservee[], maintenant = new Date()): Recurrent[] {
  const parCle = new Map<string, DepenseObservee[]>();
  for (const d of depenses) parCle.set(d.cle, [...(parCle.get(d.cle) ?? []), d]);

  const resultats: Recurrent[] = [];
  for (const [cle, liste] of parCle) {
    // Une occurrence par jour : deux paiements le même jour ne font pas un intervalle de 0.
    const parJour = new Map<number, DepenseObservee>();
    for (const d of liste) parJour.set(Math.floor(d.date.getTime() / JOUR), d);
    const tri = [...parJour.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
    if (tri.length < 2) continue;

    const ecarts = tri.slice(1).map((d, i) => (d.date.getTime() - tri[i].date.getTime()) / JOUR);
    const ecartHabituel = mediane(ecarts);
    const f = FREQUENCES.find((x) => ecartHabituel >= x.min && ecartHabituel <= x.max);
    if (!f || tri.length < f.minOccurrences) continue;

    const derniere = tri[tri.length - 1];
    if ((maintenant.getTime() - derniere.date.getTime()) / JOUR > f.actifJours) continue;

    // Montant stable : les 3 derniers à ±15 % de leur médiane.
    const recents = tri.slice(-3).map((d) => Math.abs(d.montant));
    const montant = mediane(recents);
    if (montant <= 0 || recents.some((m) => Math.abs(m - montant) / montant > 0.15)) continue;

    resultats.push({
      cle,
      libelle: derniere.libelle,
      categorie: derniere.categorie,
      frequence: f.frequence,
      montant: arrondi(montant),
      mensuel: arrondi(montant * f.parMois),
      occurrences: tri.length,
      derniere: derniere.date,
      prochaine: plusMois(derniere.date, f.pasMois),
    });
  }
  return resultats.sort((a, b) => b.mensuel - a.mensuel);
}
