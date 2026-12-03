import { prisma } from "@/lib/db";
import { jourParis } from "@/lib/budget-calcul";
import { encrypt, decrypt } from "@/lib/crypto";
import {
  listAspsps,
  startAuth,
  exchangeCodeForSession,
  getAccountBalances,
} from "@/lib/enablebanking/client";
import { sendConsentExpiryEmail } from "@/lib/email";
import { inclusDansBudgetParDefaut } from "@/lib/account-labels";

// §5.2 — liste des banques, mise en cache locale en base (Institution.externalId
// = le "name" ASPSP côté Enable Banking, combiné à country).
export async function listCachedInstitutions(country: string = "FR") {
  const aspsps = await listAspsps(country);

  // `timeout` relevé : transaction batch d'un upsert par banque FR
  // renvoyée par Enable Banking (~100+), chacun avec son aller-retour
  // réseau vers Neon — le défaut Prisma de 5000ms est trop court ici.
  await prisma.$transaction(
    aspsps.map((a) =>
      prisma.institution.upsert({
        where: { externalId: a.name },
        update: { name: a.name, logoUrl: a.logo, country },
        create: { externalId: a.name, name: a.name, logoUrl: a.logo, country },
      })
    ),
    { timeout: 30_000 }
  );

  return prisma.institution.findMany({ where: { country }, orderBy: { name: "asc" } });
}

// §5.1 — démarre le flow de consentement pour une institution (ligne DB
// Institution). `baseUrl` sert à construire le redirect_uri statique du
// callback ; contrairement à GoCardless, Enable Banking renvoie lui-même
// `state` en query param après consentement — pas besoin de le construire
// à l'avance dans l'URL, `state` suffit à transporter notre corrélation.
//
// Champs Connection réutilisés avec un sens différent de GoCardless (pas
// de migration de schéma, juste une relecture) :
// - agreementId  ← authorization_id renvoyé par POST /auth (pré-consentement)
// - requisitionId ← session_id renvoyé par POST /sessions (post-consentement)
export async function startConnection(institutionDbId: string, ownerId: string, baseUrl: string) {
  const institution = await prisma.institution.findUniqueOrThrow({ where: { id: institutionDbId } });
  if (!institution.externalId || !institution.country) {
    throw new Error("Institution incomplète (nom ASPSP ou pays manquant).");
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

  // state transporte la corrélation (connectionId + ownerId) — Enable
  // Banking nous la renvoie telle quelle après le consentement.
  const state = `${connection.id}:${ownerId}`;
  const redirectUrl = `${baseUrl}/comptes/connecter/callback`;

  try {
    // Récupère la méthode d'auth disponible pour cette banque (non stockée
    // en base, redemandée ici — un seul appel supplémentaire par connexion).
    const aspsps = await listAspsps(institution.country);
    const aspsp = aspsps.find((a) => a.name === institution.externalId);
    const authMethod = aspsp?.auth_methods.find((m) => m.psu_type === "personal" && m.approach === "REDIRECT");

    const auth = await startAuth({
      aspspName: institution.externalId,
      aspspCountry: institution.country,
      authMethod: authMethod?.name,
      redirectUrl,
      state,
      validUntil: consentExpiresAt,
    });

    await prisma.connection.update({
      where: { id: connection.id },
      data: { agreementId: auth.authorization_id, requisitionId: "awaiting_session" },
    });

    return { connectionId: connection.id, redirectLink: auth.url };
  } catch (error) {
    await prisma.connection.update({
      where: { id: connection.id },
      data: { status: "ERROR", lastError: String(error) },
    });
    throw error;
  }
}

// Réconciliation par IBAN (§5.4) — le seul identifiant stable entre deux
// connexions. L'IBAN étant chiffré en base, la comparaison se fait en
// mémoire après déchiffrement (volumes personnels, quelques comptes).
// Rattachement d'un compte renvoyé par la banque à un compte Patrimo existant :
// d'abord par l'identifiant bancaire déjà connu, sinon par IBAN — jamais pour
// une carte, qui partage l'IBAN de son compte courant (Crédit Mutuel) — et
// jamais deux comptes bancaires sur le même compte Patrimo dans une session :
// sinon carte et compte courant écrasaient tour à tour le même compte.
export function choisirCompteExistant<T extends { id: string }>(
  parUid: T | null,
  parIban: T | null,
  estCarte: boolean,
  dejaLies: Set<string>
): T | null {
  const candidat = parUid ?? (estCarte ? null : parIban);
  return candidat && !dejaLies.has(candidat.id) ? candidat : null;
}

async function findAccountByIban(iban: string) {
  const candidates = await prisma.account.findMany({ where: { iban: { not: null } } });
  for (const account of candidates) {
    if (account.iban && decrypt(account.iban) === iban) return account;
  }
  return null;
}

// §5.1 (fin du flow) — après le retour de callback, échange le code
// d'autorisation contre une session et crée/rattache les ACCOUNT
// correspondants. Les nouveaux comptes sont créés avec un type par défaut
// (COMPTE_COURANT) — à corriger manuellement si besoin, l'agrégateur ne
// renvoie pas un typage fiable et homogène entre banques.
export async function completeConnection(connectionId: string, ownerId: string, code: string) {
  const connection = await prisma.connection.findUniqueOrThrow({ where: { id: connectionId } });

  const session = await exchangeCodeForSession(code).catch(async (error) => {
    await prisma.connection.update({
      where: { id: connectionId },
      data: { status: "ERROR", lastError: String(error) },
    });
    throw error;
  });

  const createdOrLinked: { accountId: string; isNew: boolean }[] = [];
  const dejaLies = new Set<string>();
  const owner = await prisma.owner.findUniqueOrThrow({ where: { id: ownerId }, select: { type: true } });

  for (const ebAccount of session.accounts) {
    // account_id peut être absent/incomplet (comptes de test type Mock
    // ASPSP, ou banques identifiant leurs comptes par bban/pan/other plutôt
    // que iban) — pas d'IBAN dans ce cas, pas de réconciliation possible,
    // le compte est simplement toujours créé en nouveau.
    const iban = ebAccount.account_id?.iban;
    const label = ebAccount.name || "Compte bancaire";

    const balances = await getAccountBalances(ebAccount.uid).catch(() => ({ balances: [] }));
    const balance = balances.balances[0]?.balance_amount.amount;

    const estCarte = ebAccount.cash_account_type === "CARD";
    const parUid = await prisma.account.findFirst({ where: { externalAccountId: ebAccount.uid } });
    const parIban = !parUid && iban ? await findAccountByIban(iban) : null;
    const existing = choisirCompteExistant(parUid, parIban, estCarte, dejaLies);

    if (existing) {
      await prisma.account.update({
        where: { id: existing.id },
        data: { connectionId: connection.id, feedMode: "API_SYNC", isActive: true, externalAccountId: ebAccount.uid },
      });
      dejaLies.add(existing.id);
      createdOrLinked.push({ accountId: existing.id, isNew: false });
    } else {
      const account = await prisma.account.create({
        data: {
          ownerId,
          institutionId: connection.institutionId,
          connectionId: connection.id,
          label: estCarte && !/carte/i.test(label) ? `Carte ${label}` : label,
          iban: iban ? encrypt(iban) : null,
          externalAccountId: ebAccount.uid,
          accountType: "COMPTE_COURANT",
          // Sans ça, le défaut du schéma (true) incluait aussi les comptes de l'EURL/SCI (issue #24).
          includeInBudget: inclusDansBudgetParDefaut("COMPTE_COURANT", owner.type),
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
            valuationDate: jourParis(new Date()),
            balance: Number(balance),
            source: "API",
          },
        });
      }
      dejaLies.add(account.id);
      createdOrLinked.push({ accountId: account.id, isNew: true });
    }
  }

  await prisma.connection.update({
    where: { id: connectionId },
    data: { status: "ACTIVE", requisitionId: session.session_id, lastSyncAt: new Date(), lastError: null },
  });

  return createdOrLinked;
}

// Retour de la banque sans autorisation (refus, erreur Enable Banking, code
// absent) : gardé sur la tentative et dans les logs Vercel. Sans ça, une
// connexion ratée restait muette en « PENDING » (BoursoBank, décembre 2026).
// Seule une tentative encore en attente est marquée : un retour rejoué ne
// dégrade pas une connexion déjà active.
export async function enregistrerEchecConnexion(connectionId: string, message: string) {
  console.error(`[connexion] échec au retour de la banque (${connectionId}) : ${message}`);
  await prisma.connection.updateMany({
    where: { id: connectionId, status: "PENDING" },
    data: { status: "ERROR", lastError: message.slice(0, 500) },
  });
}

// §5.4 — le consentement DSP2 expire à 90 jours sans exception. Recalcule
// le statut à partir de consentExpiresAt (jamais l'inverse : le statut
// n'est qu'une projection de la date, jamais modifié directement ailleurs).
// N'agit que sur ACTIVE/EXPIRING_SOON — laisse ERROR/PENDING inchangés.
const EXPIRING_SOON_THRESHOLD_DAYS = 14;

export async function refreshConnectionStatuses() {
  const now = new Date();
  const connections = await prisma.connection.findMany({
    where: { status: { in: ["ACTIVE", "EXPIRING_SOON"] } },
  });

  let expiringSoon = 0;
  let expired = 0;
  for (const c of connections) {
    const daysLeft = (c.consentExpiresAt.getTime() - now.getTime()) / 86_400_000;
    if (daysLeft <= 0) {
      await prisma.connection.update({ where: { id: c.id }, data: { status: "EXPIRED" } });
      expired++;
    } else if (daysLeft <= EXPIRING_SOON_THRESHOLD_DAYS && c.status !== "EXPIRING_SOON") {
      await prisma.connection.update({ where: { id: c.id }, data: { status: "EXPIRING_SOON" } });
      expiringSoon++;
    }
  }
  return { expiringSoon, expired };
}

// §5.4 J-7 — email envoyé une seule fois par connexion (expiryAlertSentAt),
// pas rechaque jour jusqu'à l'expiration.
//
// Une reconnexion crée une nouvelle connexion et y rattache les comptes :
// l'ancienne, vidée (ou ne gardant qu'un compte archivé), n'a plus besoin
// de rien — sans ce filtre, 12 anciennes connexions auraient envoyé 12
// e-mails « à renouveler » le 06/12/2026 et resté en bannière.
const AVEC_COMPTE_ACTIF = { accounts: { some: { isActive: true } } };

export async function sendExpiryWarningEmails() {
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 86_400_000);
  const connections = await prisma.connection.findMany({
    where: {
      status: { in: ["ACTIVE", "EXPIRING_SOON"] },
      consentExpiresAt: { lte: sevenDaysFromNow },
      expiryAlertSentAt: null,
      ...AVEC_COMPTE_ACTIF,
    },
    include: { institution: true },
  });

  // Marquée « prévenue » seulement si l'e-mail est parti : sinon il sera
  // retenté le lendemain. Un échec d'envoi ne bloque jamais la synchro.
  let envoyes = 0;
  for (const c of connections) {
    try {
      await sendConsentExpiryEmail(c.institution.name, c.consentExpiresAt);
      await prisma.connection.update({ where: { id: c.id }, data: { expiryAlertSentAt: now } });
      envoyes++;
    } catch (error) {
      console.error(`[cron/sync] alerte d'expiration ${c.institution.name} non envoyée :`, error instanceof Error ? error.message : error);
    }
  }
  return envoyes;
}

// Pour la bannière dashboard + le CTA "Reconnecter" (§5.4) — un compte de
// la connexion suffit, reconnectAccountAction en dérive institution/owner.
export async function listConnectionsNeedingAttention() {
  return prisma.connection.findMany({
    where: { status: { in: ["EXPIRING_SOON", "EXPIRED"] }, ...AVEC_COMPTE_ACTIF },
    include: { institution: true, accounts: { take: 1, select: { id: true } } },
    orderBy: { consentExpiresAt: "asc" },
  });
}
