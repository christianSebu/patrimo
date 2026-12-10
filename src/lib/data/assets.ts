import { listAccountsByOwner, getFirstSnapshotValueByAccount } from "@/lib/data/accounts";
import { listPropertiesByOwner } from "@/lib/data/properties";
import { listOtherAssetsByOwner } from "@/lib/data/other-assets";
import { ACCOUNT_TYPE_LABELS, categoryForAccountType, type AssetCategory } from "@/lib/account-labels";
import { freshnessOf, type Freshness } from "@/lib/format";
import { prisma } from "@/lib/db";
import { logoPour } from "@/lib/logos-banques";

export type AssetItem = {
  id: string;
  href: string;
  category: AssetCategory;
  ownerId: string;
  ownerName: string;
  label: string;
  subtitle: string;
  value: number;
  // Non nul pour les biens/autres actifs avec une valeur d'achat renseignée,
  // et pour les comptes crypto/investissement (PEA, assurance-vie, PER...) —
  // comparé à leur toute première valorisation enregistrée, faute de notion
  // de "prix d'achat" en base pour un compte. Toujours null pour les comptes
  // bancaires courants (rien de significatif à comparer).
  changePct: number | null;
  freshness: Freshness;
  isActive: boolean;
  // Logo de la banque (comptes seulement) ; sinon l'icône de la catégorie.
  logoUrl: string | null;
};

// Vue consolidée "Actifs" (§ ticket refonte visuelle) — fusionne comptes et
// biens immobiliers dans une seule liste catégorisée, plutôt que deux
// onglets séparés. Ne remplace pas /comptes et /biens (toujours utiles pour
// la gestion détaillée par détenteur), juste la vue d'ensemble.
export async function listAllAssets(): Promise<AssetItem[]> {
  const [accountOwners, propertyOwners, otherAssetOwners, banquesConnues] = await Promise.all([
    listAccountsByOwner(),
    listPropertiesByOwner(),
    listOtherAssetsByOwner(),
    prisma.institution.findMany({ where: { logoUrl: { not: null } }, select: { name: true, logoUrl: true } }),
  ]);

  // Même principe que pour la crypto : les enveloppes d'investissement
  // (PEA, assurance-vie, PER...) sont aussi valorisées manuellement, sans
  // "prix d'achat" en base — on affiche donc leur performance depuis leur
  // toute première valorisation enregistrée, comme la crypto. Les comptes
  // bancaires courants (catégorie COMPTES_BANCAIRES) restent exclus : une
  // variation de solde courant n'est pas une "performance".
  const trackedAccountIds = accountOwners.flatMap((owner) =>
    owner.accounts
      .filter((a) => a.isActive && categoryForAccountType(a.accountType) !== "COMPTES_BANCAIRES")
      .map((a) => a.id)
  );
  const firstSnapshotByAccount = await getFirstSnapshotValueByAccount(trackedAccountIds);

  const accountItems: AssetItem[] = accountOwners.flatMap((owner) =>
    owner.accounts
      .filter((a) => a.isActive)
      .map((a) => {
        const currentValue = Number(a.currentBalance);
        const firstValue = firstSnapshotByAccount.get(a.id);
        return {
          id: a.id,
          href: `/comptes/${a.id}`,
          category: categoryForAccountType(a.accountType),
          ownerId: owner.id,
          ownerName: owner.name,
          label: a.label,
          subtitle: `${a.institution.name} · ${ACCOUNT_TYPE_LABELS[a.accountType]}`,
          value: currentValue,
          changePct: firstValue && firstValue > 0 ? ((currentValue - firstValue) / firstValue) * 100 : null,
          freshness: freshnessOf(a.lastValuedAt),
          isActive: a.isActive,
          logoUrl: a.institution.logoUrl ?? logoPour(a.institution.name, banquesConnues),
        };
      })
  );

  const propertyItems: AssetItem[] = propertyOwners.flatMap((owner) =>
    owner.properties.map((p) => {
      const acquisitionValue = p.acquisitionValue !== null ? Number(p.acquisitionValue) : null;
      const currentValue = Number(p.currentValue);
      return {
        id: p.id,
        href: `/biens/${p.id}`,
        category: "IMMOBILIER" as const,
        ownerId: owner.id,
        ownerName: owner.name,
        label: p.label,
        subtitle: p.address ?? (p.loans.length > 0 ? `${p.loans.length} crédit(s) lié(s)` : "—"),
        value: currentValue,
        changePct:
          acquisitionValue && acquisitionValue > 0 ? ((currentValue - acquisitionValue) / acquisitionValue) * 100 : null,
        freshness: freshnessOf(p.lastValuedAt),
        isActive: p.isActive,
        logoUrl: null,
      };
    })
  );

  const otherItems: AssetItem[] = otherAssetOwners.flatMap((owner) =>
    owner.otherAssets.map((o) => {
      const acquisitionValue = o.acquisitionValue !== null ? Number(o.acquisitionValue) : null;
      const currentValue = Number(o.currentValue);
      return {
        id: o.id,
        href: `/autres-actifs/${o.id}`,
        category: "AUTRES" as const,
        ownerId: owner.id,
        ownerName: owner.name,
        label: o.label,
        subtitle: o.description ?? "—",
        value: currentValue,
        changePct:
          acquisitionValue && acquisitionValue > 0 ? ((currentValue - acquisitionValue) / acquisitionValue) * 100 : null,
        freshness: freshnessOf(o.lastValuedAt),
        isActive: o.isActive,
        logoUrl: null,
      };
    })
  );

  return [...accountItems, ...propertyItems, ...otherItems].sort((a, b) => b.value - a.value);
}
