import { prisma } from "@/lib/db";
import { chargerPatrimoine, type OwnerFilter } from "@/lib/data/dashboard";
import { lireReglagesAlertes } from "@/lib/data/alertes";
import { valeurA } from "@/lib/historique-compte";
import { analyserDiversification, repartitionPlacements, SEUILS_DEFAUT, type CompositionConnue, type Position, type Seuils } from "@/lib/diversification";
import { chargerComposition, type Part } from "@/lib/prices/composition";

// Diversification d'une vue (#48) : même patrimoine que le tableau de bord
// (pondéré par les quotes-parts), valeurs du jour.
export async function getDiversification(filter: OwnerFilter) {
  const maintenant = new Date();
  const [{ accounts, properties, otherAssets }, owners, reglages] = await Promise.all([
    chargerPatrimoine(filter),
    prisma.owner.findMany({ select: { id: true, name: true } }),
    lireReglagesAlertes(),
  ]);
  const nomDetenteur = new Map(owners.map((o) => [o.id, o.name]));
  const valeur = (releves: { valuationDate: Date; value: number }[]) => valeurA(releves, maintenant);

  const seuils: Seuils = {
    ...SEUILS_DEFAUT,
    ligne: reglages.seuilLigne,
    bien: reglages.seuilBien,
    etablissement: reglages.seuilEtablissement,
    immobilier: reglages.seuilImmobilier,
    nonLiquide: reglages.seuilNonLiquide,
  };
  const analyse = analyserDiversification(
    {
      comptes: accounts
        .map((a) => ({
          id: a.id,
          nom: a.label,
          etablissement: a.institution.name,
          deposant: nomDetenteur.get(a.ownerId) ?? "—",
          type: a.accountType,
          valeur: valeur(a.balanceSnapshots.map((s) => ({ valuationDate: s.valuationDate, value: Number(s.balance) }))),
          // Solde réel (non pondéré) : la garantie couvre tout le solde du déposant.
          soldeReel: a.isActive ? Number(a.currentBalance) : 0,
          lignes: a.holdings.map((h) => ({
            nom: h.label,
            valeur: Number(h.totalValue),
            immobilier: h.assetClass.bucket === "IMMOBILIER",
            position: !!h.isin || !!a.cryptoAddress,
          })),
        }))
        .filter((c) => c.valeur > 0),
      biens: properties.map((p) => ({ nom: p.label, valeur: valeur(p.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) }))) })),
      autres: otherAssets.map((o) => ({ nom: o.label, valeur: valeur(o.valuations.map((v) => ({ valuationDate: v.valuationDate, value: Number(v.value) }))) })),
    },
    seuils
  );
  return { analyse, seuils };
}

export async function enregistrerSeuils(seuils: Omit<Seuils, "garantie">) {
  await prisma.reglagesAlertes.upsert({
    where: { id: "reglages" },
    create: { seuilLigne: seuils.ligne, seuilBien: seuils.bien, seuilEtablissement: seuils.etablissement, seuilImmobilier: seuils.immobilier, seuilNonLiquide: seuils.nonLiquide },
    update: { seuilLigne: seuils.ligne, seuilBien: seuils.bien, seuilEtablissement: seuils.etablissement, seuilImmobilier: seuils.immobilier, seuilNonLiquide: seuils.nonLiquide },
  });
}

// ---------------------------------------------------------------------------
// Étape 2 : composition des ETF et des fonds, en cache un mois.

const DUREE_COMPOSITION_MS = 30 * 86_400_000;

// Lignes cotées de la vue (ISIN ou crypto), valeurs pondérées par les quotes-parts.
async function positionsCotees(filter: OwnerFilter): Promise<Position[]> {
  const { accounts } = await chargerPatrimoine(filter);
  return accounts
    .filter((a) => a.isActive)
    .flatMap((a) =>
      a.holdings
        .filter((h) => h.isin || a.cryptoAddress)
        .map((h) => ({ nom: h.label, isin: h.isin, valeur: Number(h.totalValue), crypto: !!a.cryptoAddress || h.assetClass.bucket === "CRYPTO" }))
    );
}

export async function getRepartitionPlacements(filter: OwnerFilter) {
  const positions = await positionsCotees(filter);
  const isins = [...new Set(positions.filter((p) => p.isin && !p.crypto).map((p) => p.isin!))];
  const cache = await prisma.compositionValeur.findMany({ where: { isin: { in: isins } } });
  const compositions = new Map<string, CompositionConnue>(
    cache.map((c) => [c.isin, { statut: c.statut as CompositionConnue["statut"], pays: c.pays as Part[], secteurs: c.secteurs as Part[] }])
  );
  const majLe = cache.length ? new Date(Math.min(...cache.map((c) => c.majLe.getTime()))) : null;
  return { repartition: repartitionPlacements(positions, compositions), aCompleter: isins.filter((i) => !compositions.has(i)).length, majLe };
}

// Met à jour les compositions absentes ou de plus d'un mois (toutes vues
// confondues), 4 requêtes à la fois. Une erreur sur un ISIN n'arrête pas
// les autres ; renvoie le nombre de compositions mises à jour.
export async function mettreAJourCompositions(toutes = false): Promise<number> {
  const positions = await positionsCotees("CONSOLIDE");
  const isins = [...new Set(positions.filter((p) => p.isin && !p.crypto).map((p) => p.isin!))];
  const connues = await prisma.compositionValeur.findMany({ where: { isin: { in: isins } }, select: { isin: true, majLe: true } });
  const fraiches = new Set(connues.filter((c) => !toutes && Date.now() - c.majLe.getTime() < DUREE_COMPOSITION_MS).map((c) => c.isin));
  const aFaire = isins.filter((i) => !fraiches.has(i));
  let faites = 0;
  for (let i = 0; i < aFaire.length; i += 4) {
    await Promise.all(
      aFaire.slice(i, i + 4).map(async (isin) => {
        try {
          const c = await chargerComposition(isin);
          const donnees = c
            ? { statut: c.pays.length || c.secteurs.length ? "fonds" : "introuvable", pays: c.pays, secteurs: c.secteurs }
            : { statut: "action", pays: [], secteurs: [] };
          await prisma.compositionValeur.upsert({ where: { isin }, create: { isin, ...donnees }, update: { ...donnees, majLe: new Date() } });
          faites++;
        } catch {
          // Boursorama injoignable ou page changée : on réessaiera au prochain passage.
        }
      })
    );
  }
  return faites;
}
