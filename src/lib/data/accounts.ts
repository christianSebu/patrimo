import { prisma } from "@/lib/db";
import type { AccountType, FiscalEnvelope, CryptoChain } from "@/generated/prisma/client";
import { defaultAssetClassNameFor } from "@/lib/account-labels";
import { encrypt } from "@/lib/crypto";
import { getChainBalance, getEurPrice } from "@/lib/wallet/client";

export async function listOwners() {
  return prisma.owner.findMany({ orderBy: { type: "asc" } });
}

export async function listAccountsByOwner() {
  const owners = await prisma.owner.findMany({
    orderBy: { type: "asc" },
    include: {
      accounts: {
        include: { institution: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  return owners;
}

// Valeur de la toute première valorisation enregistrée par compte — sert de
// point de départ pour une performance "depuis le début" (§ page Actifs,
// utilisé pour les wallets crypto qui n'ont pas de notion d'"acquisitionValue"
// comme un bien immobilier). Un seul aller-retour DB pour tous les comptes
// demandés plutôt qu'une requête par compte.
export async function getFirstSnapshotValueByAccount(accountIds: string[]): Promise<Map<string, number>> {
  if (accountIds.length === 0) return new Map();
  const snapshots = await prisma.balanceSnapshot.findMany({
    where: { accountId: { in: accountIds } },
    orderBy: { valuationDate: "asc" },
    select: { accountId: true, balance: true },
  });
  const firstByAccount = new Map<string, number>();
  for (const s of snapshots) {
    if (!firstByAccount.has(s.accountId)) firstByAccount.set(s.accountId, Number(s.balance));
  }
  return firstByAccount;
}

export async function getAccountDetail(id: string) {
  const account = await prisma.account.findUnique({
    where: { id },
    include: {
      owner: true,
      institution: true,
      balanceSnapshots: { orderBy: { valuationDate: "desc" }, take: 24 },
    },
  });
  if (!account) return null;
  // L'IBAN n'est jamais renvoyé en clair à l'affichage — seul son statut
  // (renseigné ou non) sert à piloter le formulaire d'édition (§3.3).
  const { iban, ...rest } = account;
  return { ...rest, hasIban: iban !== null };
}

// Candidats pour "lier ce compte à un compte déjà connecté" (§5.4) —
// comptes créés par une connexion bancaire, potentiellement en doublon
// d'un compte saisi manuellement du même titulaire.
export async function listApiSyncAccounts() {
  return prisma.account.findMany({
    where: { feedMode: "API_SYNC" },
    include: { institution: true, owner: true },
    orderBy: { createdAt: "desc" },
  });
}

async function findOrCreateInstitution(name: string) {
  const trimmed = name.trim();
  const existing = await prisma.institution.findFirst({ where: { name: trimmed } });
  if (existing) return existing;
  return prisma.institution.create({ data: { name: trimmed } });
}

async function getDefaultAssetClassId(accountType: AccountType) {
  const name = defaultAssetClassNameFor(accountType);
  const assetClass = await prisma.assetClass.findUnique({ where: { name } });
  if (!assetClass) throw new Error(`Classe d'actifs "${name}" introuvable — vérifier le seed.`);
  return assetClass.id;
}

export type CreateManualAccountInput = {
  ownerId: string;
  institutionName: string;
  label: string;
  accountType: AccountType;
  fiscalEnvelope: FiscalEnvelope;
  initialBalance?: number;
  initialValuationDate?: Date;
  // IBAN optionnel : permet la réconciliation automatique par IBAN (§5.4) si
  // ce compte est plus tard retrouvé via une connexion bancaire Enable
  // Banking, plutôt que de créer un compte en doublon.
  iban?: string;
};

export async function createManualAccount(input: CreateManualAccountInput) {
  const institution = await findOrCreateInstitution(input.institutionName);
  // Résolu avant la transaction (comme l'institution) : évite de faire
  // patienter une transaction interactive sur une requête supplémentaire,
  // ce qui peut dépasser son timeout sur des connexions limitées.
  const assetClassId =
    input.initialBalance !== undefined ? await getDefaultAssetClassId(input.accountType) : undefined;

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.create({
      data: {
        ownerId: input.ownerId,
        institutionId: institution.id,
        label: input.label,
        iban: input.iban ? encrypt(input.iban) : null,
        accountType: input.accountType,
        feedMode: "MANUAL",
        fiscalEnvelope: input.fiscalEnvelope,
        currentBalance: input.initialBalance ?? 0,
        lastValuedAt: input.initialBalance !== undefined ? (input.initialValuationDate ?? new Date()) : null,
      },
    });

    if (input.initialBalance !== undefined) {
      const valuationDate = input.initialValuationDate ?? new Date();
      await tx.balanceSnapshot.create({
        data: {
          accountId: account.id,
          valuationDate,
          balance: input.initialBalance,
          source: "MANUAL",
        },
      });

      // Un HOLDING unique par compte manuel dès la création (§4.3) — la
      // classe d'actifs par défaut est une hypothèse de répartition, pas une
      // composition réelle observée (réservé à l'import de relevés, V2 §9).
      await tx.holding.create({
        data: {
          accountId: account.id,
          assetClassId: assetClassId!,
          label: input.label,
          totalValue: input.initialBalance,
          valuationDate,
        },
      });
    }

    return account;
  });
}

export type CreateCryptoAccountInput = {
  ownerId: string;
  label: string;
  cryptoChain: CryptoChain;
  cryptoAddress: string;
};

// Wallet self-custody (Ledger, etc.) — pas de solde initial saisi à la
// création : le premier rafraîchissement (refreshCryptoBalance) le lit
// directement sur la blockchain, pas de DSP2 pour la crypto (cf. ticket).
export async function createCryptoAccount(input: CreateCryptoAccountInput) {
  const institution = await findOrCreateInstitution("Wallet crypto");
  return prisma.account.create({
    data: {
      ownerId: input.ownerId,
      institutionId: institution.id,
      label: input.label,
      accountType: "CRYPTO",
      feedMode: "MANUAL",
      fiscalEnvelope: "AUCUNE",
      cryptoChain: input.cryptoChain,
      cryptoAddress: input.cryptoAddress.trim(),
      currentBalance: 0,
    },
  });
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Lit le solde on-chain + le cours EUR courant, et met à jour compte,
// historique et holding. Déclenché à la demande (pas de sync automatique
// façon DSP2 pour la crypto) — cf. bouton "Rafraîchir" sur la fiche compte.
export async function refreshCryptoBalance(accountId: string) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
  if (account.accountType !== "CRYPTO" || !account.cryptoChain || !account.cryptoAddress) {
    throw new Error("Ce compte n'est pas un wallet crypto.");
  }

  const [nativeBalance, eurPrice] = await Promise.all([
    getChainBalance(account.cryptoChain, account.cryptoAddress),
    getEurPrice(account.cryptoChain),
  ]);
  const eurValue = nativeBalance * eurPrice;
  const valuationDate = startOfDay(new Date());
  const assetClassId = await getDefaultAssetClassId("CRYPTO");

  await prisma.$transaction(async (tx) => {
    await tx.account.update({
      where: { id: accountId },
      data: { currentBalance: eurValue, lastValuedAt: valuationDate },
    });

    await tx.balanceSnapshot.upsert({
      where: { accountId_valuationDate: { accountId, valuationDate } },
      update: { balance: eurValue, source: "API" },
      create: { accountId, valuationDate, balance: eurValue, source: "API" },
    });

    // Un HOLDING unique par compte (§4.3) — quantité en unité native
    // (BTC/ETH), valorisé en EUR au cours du jour.
    const existingHolding = await tx.holding.findFirst({ where: { accountId } });
    const holdingData = {
      assetClassId,
      label: account.label,
      quantity: nativeBalance,
      unitValue: eurPrice,
      totalValue: eurValue,
      valuationDate,
    };
    if (existingHolding) {
      await tx.holding.update({ where: { id: existingHolding.id }, data: holdingData });
    } else {
      await tx.holding.create({ data: { accountId, ...holdingData } });
    }
  });

  return { nativeBalance, eurPrice, eurValue };
}

export type UpdateManualAccountInput = {
  label: string;
  ownerId: string;
  fiscalEnvelope: FiscalEnvelope;
  // Laissé vide = ne change pas l'IBAN existant (jamais réaffiché en clair
  // dans le formulaire, cf. getAccountDetail).
  iban?: string;
  // Expose ce compte en lecture seule à l'appli de gestion locative via GET /api/transactions
  // (rapprochement bancaire des loyers).
  partageLocatis: boolean;
};

export async function updateAccount(id: string, input: UpdateManualAccountInput) {
  return prisma.account.update({
    where: { id },
    data: {
      label: input.label,
      ownerId: input.ownerId,
      fiscalEnvelope: input.fiscalEnvelope,
      partageLocatis: input.partageLocatis,
      ...(input.iban ? { iban: encrypt(input.iban) } : {}),
    },
  });
}

// Fusionne un compte créé par une connexion bancaire (doublon) dans un
// compte saisi manuellement, pour ne perdre ni l'historique manuel ni le
// premier point de synchro API (§5.4). Le compte manuel devient ensuite
// API_SYNC et hérite de la connexion ; le doublon est supprimé.
export async function mergeIntoManualAccount(manualAccountId: string, apiAccountId: string) {
  if (manualAccountId === apiAccountId) {
    throw new Error("Impossible de fusionner un compte avec lui-même.");
  }

  const [manualAccount, apiAccount] = await Promise.all([
    prisma.account.findUniqueOrThrow({ where: { id: manualAccountId } }),
    prisma.account.findUniqueOrThrow({ where: { id: apiAccountId } }),
  ]);
  if (apiAccount.feedMode !== "API_SYNC" || !apiAccount.connectionId) {
    throw new Error("Le compte sélectionné n'est pas un compte issu d'une connexion bancaire.");
  }

  await prisma.$transaction(async (tx) => {
    // Les BalanceSnapshot du compte manuel et de son doublon peuvent
    // partager une date (ex. les deux ont un point "aujourd'hui") — la
    // contrainte unique [accountId, valuationDate] empêcherait alors le
    // déplacement direct. Le point issu de l'API est prioritaire (source de
    // vérité désormais) : on écrase le point manuel du même jour.
    const apiSnapshots = await tx.balanceSnapshot.findMany({ where: { accountId: apiAccountId } });
    for (const snapshot of apiSnapshots) {
      await tx.balanceSnapshot.deleteMany({
        where: { accountId: manualAccountId, valuationDate: snapshot.valuationDate },
      });
      await tx.balanceSnapshot.update({ where: { id: snapshot.id }, data: { accountId: manualAccountId } });
    }

    await tx.transaction.updateMany({ where: { accountId: apiAccountId }, data: { accountId: manualAccountId } });
    await tx.holding.updateMany({ where: { accountId: apiAccountId }, data: { accountId: manualAccountId } });
    await tx.loan.updateMany({ where: { accountId: apiAccountId }, data: { accountId: manualAccountId } });

    await tx.account.update({
      where: { id: manualAccountId },
      data: {
        connectionId: apiAccount.connectionId,
        institutionId: apiAccount.institutionId,
        feedMode: "API_SYNC",
        iban: apiAccount.iban ?? manualAccount.iban,
        currentBalance: apiAccount.currentBalance,
        lastValuedAt: apiAccount.lastValuedAt,
        isActive: true,
      },
    });

    await tx.account.delete({ where: { id: apiAccountId } });
  });

  return prisma.account.findUniqueOrThrow({ where: { id: manualAccountId } });
}

// Pour le bouton "Reconnecter" (§ backfill externalAccountId + renouvellement
// de consentement DSP2, L8) — juste ce qu'il faut pour relancer startConnection
// sur la même banque/détenteur.
export async function getAccountConnectionInfo(id: string) {
  return prisma.account.findUniqueOrThrow({
    where: { id },
    select: { institutionId: true, ownerId: true, feedMode: true },
  });
}

export async function setAccountActive(id: string, isActive: boolean) {
  return prisma.account.update({ where: { id }, data: { isActive } });
}

// Suppression définitive uniquement autorisée si le compte n'a aucun
// historique — sinon on perdrait des points de la courbe de patrimoine net.
// Dans les autres cas, on archive (isActive = false) plutôt que supprimer.
export async function deleteAccountIfEmpty(id: string) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id } });
  // Un wallet crypto reste toujours supprimable même avec un historique :
  // sa source de vérité est la blockchain elle-même, pas nos snapshots —
  // rien n'est réellement perdu (re-ajouter la même adresse resynchronise
  // tout). Ne s'applique pas aux comptes manuels/bancaires, seule trace de
  // leur historique de valorisation.
  if (account.accountType === "CRYPTO") {
    await prisma.account.delete({ where: { id } });
    return;
  }

  const snapshotCount = await prisma.balanceSnapshot.count({ where: { accountId: id } });
  if (snapshotCount > 0) {
    throw new Error("Impossible de supprimer un compte avec un historique de valorisation — archive-le à la place.");
  }
  await prisma.account.delete({ where: { id } });
}
