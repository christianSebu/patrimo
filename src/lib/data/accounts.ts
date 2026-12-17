import { prisma } from "@/lib/db";
import { jourParis } from "@/lib/budget-calcul";
import type { AccountType, FiscalEnvelope, CryptoChain } from "@/generated/prisma/client";
import { defaultAssetClassNameFor, inclusDansBudgetParDefaut } from "@/lib/account-labels";
import { encrypt } from "@/lib/crypto";
import { getChainBalance, getEurQuoteCrypto, chaineDepuisCode } from "@/lib/wallet/client";
import { getEurQuoteForIsin } from "@/lib/prices/boursorama";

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
      balanceSnapshots: { orderBy: { valuationDate: "desc" } },
      holdings: { orderBy: { createdAt: "asc" }, include: { assetClass: true } },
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
  const owner = await prisma.owner.findUniqueOrThrow({ where: { id: input.ownerId }, select: { type: true } });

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
        includeInBudget: inclusDansBudgetParDefaut(input.accountType, owner.type),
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
      includeInBudget: false,
    },
  });
}

// Lit le solde on-chain + le cours EUR courant, et met à jour compte,
// historique et holding. Déclenché à la demande (pas de sync automatique
// façon DSP2 pour la crypto) — cf. bouton "Rafraîchir" sur la fiche compte.
export async function refreshCryptoBalance(accountId: string) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
  if (account.accountType !== "CRYPTO" || !account.cryptoChain || !account.cryptoAddress) {
    throw new Error("Ce compte n'est pas un wallet crypto.");
  }

  const [nativeBalance, { price: eurPrice, variation }] = await Promise.all([
    getChainBalance(account.cryptoChain, account.cryptoAddress),
    getEurQuoteCrypto(account.cryptoChain),
  ]);
  const eurValue = nativeBalance * eurPrice;
  const valuationDate = jourParis(new Date());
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
      variationJour: variation,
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

// §PEA/AV/PER — pas de DSP2 pour le détail des lignes (les banques
// n'exposent que le solde global), donc saisie manuelle de chaque position
// (ISIN + quantité), prix récupéré via Boursorama (cf.
// src/lib/prices/boursorama.ts) comme pour la crypto.
export type AddPositionInput = {
  accountId: string;
  isin: string;
  label: string;
  quantity: number;
  averageCost?: number | null; // PRU (issue #33), facultatif
};

export async function addPositionToAccount(input: AddPositionInput) {
  const account = await prisma.account.findUniqueOrThrow({ where: { id: input.accountId } });
  const assetClassId = await getDefaultAssetClassId(account.accountType);

  await prisma.$transaction(async (tx) => {
    // La toute première position réelle remplace le holding générique créé
    // à l'ouverture du compte (solde global saisi sans détail) — sinon la
    // somme des positions double-compterait ce solde initial.
    const existingHoldings = await tx.holding.findMany({ where: { accountId: input.accountId } });
    const genericHolding = existingHoldings.find((h) => h.isin === null);
    const hasRealPosition = existingHoldings.some((h) => h.isin !== null);
    if (genericHolding && !hasRealPosition) {
      await tx.holding.delete({ where: { id: genericHolding.id } });
    }

    await tx.holding.create({
      data: {
        accountId: input.accountId,
        assetClassId,
        label: input.label,
        isin: input.isin.trim().toUpperCase(),
        quantity: input.quantity,
        averageCost: input.averageCost ?? null,
        totalValue: 0,
        valuationDate: jourParis(new Date()),
      },
    });
  });

  // Prix immédiat plutôt que de laisser la position à 0 en attendant le
  // prochain rafraîchissement manuel ou le cron du lendemain (même logique
  // que createCryptoAccountAction). refreshAccountPositions isole déjà ses
  // erreurs par position (retournées, jamais levées) tant qu'il reste au
  // moins une position avec ISIN — toujours vrai ici puisqu'on vient d'en
  // créer une.
  return refreshAccountPositions(input.accountId);
}

// Édition rapide de la quantité (achat/vente complémentaire sur une ligne
// déjà suivie) — recalcule juste avec le dernier prix connu, sans
// re-solliciter Boursorama : "Rafraîchir les prix" reste le geste dédié à
// ça si le cours a aussi bougé entre-temps.
// averageCost : undefined = inchangé, null = PRU effacé (issue #33).
export async function updatePositionQuantity(holdingId: string, quantity: number, averageCost?: number | null) {
  const holding = await prisma.holding.findUniqueOrThrow({ where: { id: holdingId } });
  const totalValue = quantity * Number(holding.unitValue ?? 0);
  await prisma.holding.update({
    where: { id: holdingId },
    data: { quantity, totalValue, ...(averageCost !== undefined && { averageCost }) },
  });

  const allHoldings = await prisma.holding.findMany({
    where: { accountId: holding.accountId },
    select: { totalValue: true },
  });
  const newBalance = allHoldings.reduce((sum, h) => sum + Number(h.totalValue), 0);
  // Point de valeur du jour, comme « Rafraîchir les prix » : sans lui, le
  // patrimoine et les courbes (qui lisent les snapshots) ignoraient la
  // nouvelle quantité jusqu'à la synchro suivante.
  const accountId = holding.accountId;
  const valuationDate = jourParis(new Date());
  await prisma.$transaction([
    prisma.account.update({ where: { id: accountId }, data: { currentBalance: newBalance, lastValuedAt: valuationDate } }),
    prisma.balanceSnapshot.upsert({
      where: { accountId_valuationDate: { accountId, valuationDate } },
      update: { balance: newBalance },
      create: { accountId, valuationDate, balance: newBalance, source: "MANUAL" },
    }),
  ]);

  return accountId;
}

export async function deletePosition(holdingId: string) {
  const holding = await prisma.holding.findUniqueOrThrow({ where: { id: holdingId } });
  await prisma.holding.delete({ where: { id: holdingId } });

  const remaining = await prisma.holding.findMany({
    where: { accountId: holding.accountId },
    select: { totalValue: true },
  });
  const newBalance = remaining.reduce((sum, h) => sum + Number(h.totalValue), 0);
  await prisma.account.update({ where: { id: holding.accountId }, data: { currentBalance: newBalance } });

  return holding.accountId;
}

// §PEA/CTO — le solde non investi (en attente d'affectation, issu d'un
// versement ou d'une vente) n'est pas une position avec ISIN : modélisé
// comme un HOLDING dédié (isin = null, classe d'actifs "Liquidités"),
// distinct du holding générique créé à l'ouverture du compte qui utilise
// "Actions" (cf. defaultAssetClassNameFor) — pas de collision entre les
// deux, donc la poche espèces survit à l'ajout de positions réelles
// (addPositionToAccount ne supprime que le holding générique "Actions").
export async function setCashPosition(accountId: string, amount: number) {
  const liquiditesAssetClass = await prisma.assetClass.findUniqueOrThrow({ where: { name: "Liquidités" } });
  const valuationDate = jourParis(new Date());

  await prisma.$transaction(async (tx) => {
    const existing = await tx.holding.findFirst({
      where: { accountId, isin: null, assetClassId: liquiditesAssetClass.id },
    });
    if (existing) {
      await tx.holding.update({ where: { id: existing.id }, data: { totalValue: amount, valuationDate } });
    } else {
      await tx.holding.create({
        data: {
          accountId,
          assetClassId: liquiditesAssetClass.id,
          label: "Espèces",
          totalValue: amount,
          valuationDate,
        },
      });
    }

    const allHoldings = await tx.holding.findMany({ where: { accountId }, select: { totalValue: true } });
    const newBalance = allHoldings.reduce((sum, h) => sum + Number(h.totalValue), 0);
    await tx.account.update({ where: { id: accountId }, data: { currentBalance: newBalance } });
  });

  return accountId;
}

export async function removeCashPosition(accountId: string) {
  const liquiditesAssetClass = await prisma.assetClass.findUniqueOrThrow({ where: { name: "Liquidités" } });

  await prisma.$transaction(async (tx) => {
    await tx.holding.deleteMany({ where: { accountId, isin: null, assetClassId: liquiditesAssetClass.id } });
    const remaining = await tx.holding.findMany({ where: { accountId }, select: { totalValue: true } });
    const newBalance = remaining.reduce((sum, h) => sum + Number(h.totalValue), 0);
    await tx.account.update({ where: { id: accountId }, data: { currentBalance: newBalance } });
  });
}

export type RefreshPositionsResult = {
  updated: number;
  newBalance: number;
  errors: { label: string; isin: string; detail: string }[];
};

// Rafraîchit le prix de chaque position avec ISIN, puis recalcule le solde
// du compte comme la somme de TOUTES ses positions (avec ou sans ISIN — un
// éventuel holding générique résiduel reste inclus). Chaque position est
// isolée dans son propre try/catch, comme le sync crypto : un ISIN
// introuvable sur Boursorama ne doit pas bloquer les autres lignes.
export async function refreshAccountPositions(accountId: string): Promise<RefreshPositionsResult> {
  const holdings = await prisma.holding.findMany({ where: { accountId, isin: { not: null } } });
  if (holdings.length === 0) {
    throw new Error("Ce compte n'a aucune position avec ISIN à rafraîchir.");
  }

  const valuationDate = jourParis(new Date());
  const errors: RefreshPositionsResult["errors"] = [];
  let updated = 0;

  for (const holding of holdings) {
    try {
      // Crypto détenue sur une plateforme (Trade Republic…) : cours CoinGecko.
      const chaine = chaineDepuisCode(holding.isin!);
      const quote = chaine ? { ...(await getEurQuoteCrypto(chaine)), fraisCourants: null } : await getEurQuoteForIsin(holding.isin!);
      const quantity = Number(holding.quantity ?? 0);
      const totalValue = quantity * quote.price;
      await prisma.holding.update({
        where: { id: holding.id },
        // Frais absents de la page : la dernière valeur connue est gardée.
        data: {
          unitValue: quote.price,
          totalValue,
          valuationDate,
          variationJour: quote.variation,
          ...(quote.fraisCourants !== null && { fraisCourants: quote.fraisCourants }),
        },
      });
      updated++;
    } catch (error) {
      errors.push({
        label: holding.label,
        isin: holding.isin!,
        detail: error instanceof Error ? error.message : "Erreur inconnue.",
      });
    }
  }

  const allHoldings = await prisma.holding.findMany({ where: { accountId }, select: { totalValue: true } });
  const newBalance = allHoldings.reduce((sum, h) => sum + Number(h.totalValue), 0);

  await prisma.$transaction([
    prisma.account.update({ where: { id: accountId }, data: { currentBalance: newBalance, lastValuedAt: valuationDate } }),
    prisma.balanceSnapshot.upsert({
      where: { accountId_valuationDate: { accountId, valuationDate } },
      update: { balance: newBalance, source: "API" },
      create: { accountId, valuationDate, balance: newBalance, source: "API" },
    }),
  ]);

  return { updated, newBalance, errors };
}

export type UpdateManualAccountInput = {
  label: string;
  ownerId: string;
  institutionName: string;
  fiscalEnvelope: FiscalEnvelope;
  // Laissé vide = ne change pas l'IBAN existant (jamais réaffiché en clair
  // dans le formulaire, cf. getAccountDetail).
  iban?: string;
  // § module Budget — ce compte sert-il la vie de tous les jours ?
  includeInBudget: boolean;
  // Épargne de précaution (#58) : choix explicite fait sur la fiche.
  inclureEpargnePrecaution: boolean;
  // Frais de gestion annuels en % (issue #34) ; null = non renseignés.
  fraisGestion?: number | null;
};

export async function updateAccount(id: string, input: UpdateManualAccountInput) {
  const institution = await findOrCreateInstitution(input.institutionName);
  return prisma.account.update({
    where: { id },
    data: {
      label: input.label,
      ownerId: input.ownerId,
      institutionId: institution.id,
      fiscalEnvelope: input.fiscalEnvelope,
      includeInBudget: input.includeInBudget,
      inclureEpargnePrecaution: input.inclureEpargnePrecaution,
      ...(input.fraisGestion !== undefined && { fraisGestion: input.fraisGestion }),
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
        // Sans lui, la synchro quotidienne ignorait le compte fusionné (audit n° 1).
        externalAccountId: apiAccount.externalAccountId,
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

// Le patrimoine passé compte aussi les comptes archivés (audit n° 7) : un
// relevé du jour à 0 € marque la fin du compte, son solde le rétablit.
// Rien d'écrit pour un compte sans historique : il reste supprimable.
export async function setAccountActive(id: string, isActive: boolean) {
  const valuationDate = jourParis(new Date());
  return prisma.$transaction(async (tx) => {
    const account = await tx.account.update({ where: { id }, data: { isActive } });
    if ((await tx.balanceSnapshot.count({ where: { accountId: id } })) === 0) return account;
    const balance = isActive ? account.currentBalance : 0;
    await tx.balanceSnapshot.upsert({
      where: { accountId_valuationDate: { accountId: id, valuationDate } },
      update: { balance },
      create: { accountId: id, valuationDate, balance, source: "MANUAL" },
    });
    return account;
  });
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
