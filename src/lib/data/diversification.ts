import { prisma } from "@/lib/db";
import { chargerPatrimoine, type OwnerFilter } from "@/lib/data/dashboard";
import { lireReglagesAlertes } from "@/lib/data/alertes";
import { valeurA } from "@/lib/historique-compte";
import { analyserDiversification, SEUILS_DEFAUT, type Seuils } from "@/lib/diversification";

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
