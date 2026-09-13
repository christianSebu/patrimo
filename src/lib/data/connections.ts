import { prisma } from "@/lib/db";
import { encrypt, decrypt } from "@/lib/crypto";
import {
  listInstitutions as gcListInstitutions,
  createAgreement,
  createRequisition,
  getRequisition,
  getAccountDetails,
  getAccountBalances,
} from "@/lib/gocardless/client";

// §5.2 — liste des banques, mise en cache locale en base (Institution.gocardlessId).
export async function listCachedInstitutions(country: string = "fr") {
  const fromGoCardless = await gcListInstitutions(country);

  await prisma.$transaction(
    fromGoCardless.map((inst) =>
      prisma.institution.upsert({
        where: { gocardlessId: inst.id },
        update: { name: inst.name, logoUrl: inst.logo, country },
        create: { gocardlessId: inst.id, name: inst.name, logoUrl: inst.logo, country },
      })
    )
  );

  return prisma.institution.findMany({ where: { country }, orderBy: { name: "asc" } });
}

// §5.1 — démarre le flow de consentement pour une institution (ligne DB
// Institution, pas l'id GoCardless brut). `baseUrl` sert à construire le
// redirect_uri du callback ; `ownerId` est le détenteur par défaut pour les
// comptes créés à la complétion (encodé dans l'URL de callback plutôt que
// stocké sur Connection — c'est un paramètre de flow UI, pas un état
// durable du domaine).
//
// Piège d'ordre : GoCardless exige le redirect_uri EN ENTRÉE de la création
// de la requisition, mais ne renvoie le requisitionId qu'EN SORTIE — donc
// pas moyen de connaître l'id de la Connection avant d'appeler l'API si on
// veut l'embarquer dans l'URL. Solution : créer la ligne Connection
// (placeholder requisitionId/agreementId) d'abord pour obtenir son id,
// construire le redirect_uri avec cet id, puis appeler GoCardless et
// mettre à jour la ligne avec les vrais identifiants.
export async function startConnection(institutionDbId: string, ownerId: string, baseUrl: string) {
  const institution = await prisma.institution.findUniqueOrThrow({ where: { id: institutionDbId } });
  if (!institution.gocardlessId) {
    throw new Error("Institution sans identifiant GoCardless — impossible de démarrer une connexion.");
  }

  const now = new Date();
  const consentExpiresAt = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // plafond DSP2, §5.3

  const connection = await prisma.connection.create({
    data: {
      institutionId: institution.id,
      requisitionId: "pending",
      agreementId: "pending",
      consentGivenAt: now,
      consentExpiresAt,
      status: "PENDING",
    },
  });

  const redirectUrl = `${baseUrl}/comptes/connecter/callback?connectionId=${connection.id}&ownerId=${ownerId}`;

  try {
    const agreement = await createAgreement({ institutionId: institution.gocardlessId });
    const requisition = await createRequisition({
      institutionId: institution.gocardlessId,
      agreementId: agreement.id,
      redirectUrl,
      reference: connection.id,
    });

    await prisma.connection.update({
      where: { id: connection.id },
      data: { requisitionId: requisition.id, agreementId: agreement.id },
    });

    return { connectionId: connection.id, redirectLink: requisition.link };
  } catch (error) {
    await prisma.connection.update({
      where: { id: connection.id },
      data: { status: "ERROR", lastError: String(error) },
    });
    throw error;
  }
}

// Réconciliation par IBAN (§5.4) — le seul identifiant stable entre deux
// requisitions. L'IBAN étant chiffré en base, la comparaison se fait en
// mémoire après déchiffrement (volumes personnels, quelques comptes).
async function findAccountByIban(iban: string) {
  const candidates = await prisma.account.findMany({ where: { iban: { not: null } } });
  for (const account of candidates) {
    if (account.iban && decrypt(account.iban) === iban) return account;
  }
  return null;
}

// §5.1 (fin du flow) — après le retour de callback, récupère les comptes
// liés à la requisition et crée/rattache les ACCOUNT correspondants.
// Les nouveaux comptes sont créés avec un type par défaut (COMPTE_COURANT) —
// à corriger manuellement si besoin, GoCardless ne renvoie pas un typage
// fiable et homogène entre banques.
export async function completeConnection(connectionId: string, defaultOwnerId: string) {
  const connection = await prisma.connection.findUniqueOrThrow({ where: { id: connectionId } });
  const requisition = await getRequisition(connection.requisitionId);

  if (requisition.status !== "LN") {
    // LN = "linked" côté GoCardless ; tout autre statut = consentement pas
    // encore finalisé (l'utilisateur a pu abandonner en cours de route).
    await prisma.connection.update({
      where: { id: connectionId },
      data: { status: "ERROR", lastError: `Requisition status: ${requisition.status}` },
    });
    throw new Error(`Le consentement n'a pas abouti (statut GoCardless : ${requisition.status}).`);
  }

  const createdOrLinked: { accountId: string; isNew: boolean }[] = [];

  for (const gcAccountId of requisition.accounts) {
    const [details, balances] = await Promise.all([
      getAccountDetails(gcAccountId),
      getAccountBalances(gcAccountId).catch(() => ({ balances: [] })),
    ]);

    const iban = details.account.iban;
    const label = details.account.name || details.account.product || "Compte bancaire";
    const balance = balances.balances[0]?.balanceAmount.amount;

    const existing = iban ? await findAccountByIban(iban) : null;

    if (existing) {
      await prisma.account.update({
        where: { id: existing.id },
        data: { connectionId: connection.id, feedMode: "API_SYNC", isActive: true },
      });
      createdOrLinked.push({ accountId: existing.id, isNew: false });
    } else {
      const account = await prisma.account.create({
        data: {
          ownerId: defaultOwnerId,
          institutionId: connection.institutionId,
          connectionId: connection.id,
          label,
          iban: iban ? encrypt(iban) : null,
          accountType: "COMPTE_COURANT",
          feedMode: "API_SYNC",
          fiscalEnvelope: "AUCUNE",
          currentBalance: balance ? Number(balance) : 0,
          lastValuedAt: balance ? new Date() : null,
        },
      });
      if (balance) {
        await prisma.balanceSnapshot.create({
          data: {
            accountId: account.id,
            valuationDate: new Date(),
            balance: Number(balance),
            source: "API",
          },
        });
      }
      createdOrLinked.push({ accountId: account.id, isNew: true });
    }
  }

  await prisma.connection.update({
    where: { id: connectionId },
    data: { status: "ACTIVE", lastSyncAt: new Date(), lastError: null },
  });

  return createdOrLinked;
}

export async function listConnections() {
  return prisma.connection.findMany({
    include: { institution: true, accounts: true },
    orderBy: { consentGivenAt: "desc" },
  });
}

export async function getConnection(id: string) {
  return prisma.connection.findUnique({ where: { id }, include: { institution: true } });
}
