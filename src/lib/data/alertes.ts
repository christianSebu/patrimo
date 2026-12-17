import webpush from "web-push";
import { libelleVue } from "@/lib/vues";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { alertesPlafonds, alertesDepenses, alertesVirementsRecus, type Alerte, type Operation } from "@/lib/alertes";
import { debutDuMois, jourParis, moisVersParam, periodeBudget } from "@/lib/budget-calcul";
import { getBudgetOverview } from "@/lib/data/budget";
import { getFinancialHealthIndicators, type OwnerFilter } from "@/lib/data/dashboard";
import { alertePrecaution } from "@/lib/epargne-precaution";
import { formatDate } from "@/lib/format";
import type { SyncResult } from "@/lib/data/sync";

// Alertes sur le téléphone (issue #36) : notifications Web Push envoyées
// après la synchro du matin. Clés VAPID (identité de l'expéditeur auprès des
// services de notification) dans VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY.

export async function lireReglagesAlertes() {
  return prisma.reglagesAlertes.upsert({ where: { id: "reglages" }, update: {}, create: {} });
}

function configurerVapid(): boolean {
  const publique = process.env.VAPID_PUBLIC_KEY;
  const privee = process.env.VAPID_PRIVATE_KEY;
  if (!publique || !privee) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? `mailto:${process.env.AUTH_ALLOWED_EMAIL ?? "admin@example.com"}`, publique, privee);
  return true;
}

// Envoie à tous les appareils abonnés les alertes jamais encore parties.
// Une alerte n'est marquée « envoyée » que si au moins un appareil l'a reçue.
// `test` : notification d'essai, ni filtrée ni mémorisée.
export async function envoyerAlertes(alertes: Alerte[], { test = false } = {}): Promise<number> {
  if (alertes.length === 0 || !configurerVapid()) return 0;
  const abonnements = await prisma.abonnementPush.findMany();
  if (abonnements.length === 0) return 0;

  const deja = test
    ? new Set<string>()
    : new Set(
        (await prisma.alerteEnvoyee.findMany({ where: { cle: { in: alertes.map((a) => a.cle) } }, select: { cle: true } })).map(
          (a) => a.cle
        )
      );
  let envoyees = 0;
  for (const alerte of alertes.filter((a) => !deja.has(a.cle))) {
    const charge = JSON.stringify({ titre: alerte.titre, corps: alerte.corps, url: alerte.url });
    let recue = false;
    for (const a of abonnements) {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, charge, { TTL: 86_400 });
        recue = true;
      } catch (error) {
        const statut = (error as { statusCode?: number }).statusCode;
        // L'appareil s'est désabonné ou a été réinitialisé : abonnement mort.
        if (statut === 404 || statut === 410) await prisma.abonnementPush.deleteMany({ where: { id: a.id } });
        else console.error(`[alertes] envoi impossible (${statut ?? "réseau"}) :`, error instanceof Error ? error.message : error);
      }
    }
    if (recue) envoyees++;
    if (recue && !test) {
      await prisma.alerteEnvoyee.createMany({ data: [{ cle: alerte.cle }], skipDuplicates: true });
    }
  }
  return envoyees;
}

async function alertesDesPlafonds(maintenant: Date): Promise<Alerte[]> {
  const mois = debutDuMois(maintenant);
  const vues = await prisma.budgetPlafond.findMany({ where: { mois }, distinct: ["vue"], select: { vue: true } });
  const alertes: Alerte[] = [];
  for (const { vue } of vues) {
    const overview = await getBudgetOverview(vue as OwnerFilter, periodeBudget(moisVersParam(mois), "mois", maintenant));
    alertes.push(...alertesPlafonds(vue, moisVersParam(mois), overview.actuel.parCategorie, overview.plafonds, libelleVue(vue)));
  }
  return alertes;
}

// Opérations importées par cette synchro ET datées de la semaine : une
// reconnexion qui réimporte un an d'historique ne doit pas déclencher une
// alerte par vieille opération. Jamais un virement entre tes comptes ni une
// opération mise de côté.
const FENETRE_ALERTES_JOURS = 7;

async function nouvellesOperations(depuis: Date, filtre: Prisma.TransactionWhereInput): Promise<Operation[]> {
  const transactions = await prisma.transaction.findMany({
    where: {
      createdAt: { gte: depuis },
      bookingDate: { gte: new Date(jourParis(new Date()).getTime() - FENETRE_ALERTES_JOURS * 86_400_000) },
      isInternalTransfer: false,
      miseDeCote: false,
      ...filtre,
    },
    select: { id: true, label: true, amount: true, accountId: true, bookingDate: true, account: { select: { label: true } } },
  });
  return transactions.map((t) => ({
    id: t.id,
    label: t.label,
    amount: Number(t.amount),
    compte: t.account.label,
    accountId: t.accountId,
    bookingDate: t.bookingDate,
  }));
}

// Dépenses des comptes de la vie courante, ou opérations pas encore classées
// — jamais un versement d'épargne.
async function alertesDesDepenses(depuis: Date, seuil: number): Promise<Alerte[]> {
  const operations = await nouvellesOperations(depuis, {
    account: { includeInBudget: true },
    OR: [{ categoryId: null }, { category: { type: "DEPENSE" } }],
  });
  return alertesDepenses(operations, seuil);
}

// Toutes les entrées d'argent, sur tous les comptes.
async function alertesDesVirementsRecus(depuis: Date): Promise<Alerte[]> {
  return alertesVirementsRecus(await nouvellesOperations(depuis, { amount: { gt: 0 } }));
}

async function alertesDesConsentements(): Promise<Alerte[]> {
  const connexions = await prisma.connection.findMany({
    where: { status: { in: ["EXPIRING_SOON", "EXPIRED"] }, accounts: { some: { isActive: true } } },
    include: { institution: true },
  });
  return connexions.map((c) => ({
    cle: `consentement:${c.id}:${c.status}`,
    titre: `${c.status === "EXPIRED" ? "Consentement expiré" : "Consentement à renouveler"} : ${c.institution.name}`,
    corps:
      c.status === "EXPIRED"
        ? "La synchronisation de cette banque est suspendue. Reconnecte-la depuis le tableau de bord."
        : `Expire le ${formatDate(c.consentExpiresAt)}. Reconnecte la banque avant cette date.`,
    url: "/tableau-de-bord",
  }));
}

// Vue Consolidé seulement, pour ne pas recevoir la même alerte deux fois ;
// une par mois au plus (clé du mois).
async function alerteDePrecaution(maintenant: Date): Promise<Alerte[]> {
  const { precaution } = await getFinancialHealthIndicators("CONSOLIDE");
  const alerte = precaution && alertePrecaution("CONSOLIDE", moisVersParam(debutDuMois(maintenant)), precaution, precaution.objectifMois);
  return alerte ? [alerte] : [];
}

function alerteSynchro(resultats: SyncResult[], maintenant: Date): Alerte[] {
  const echecs = resultats.filter((r) => r.status === "error");
  if (echecs.length === 0) return [];
  return [
    {
      cle: `synchro:${jourParis(maintenant).toISOString().slice(0, 10)}`,
      titre: `Synchro du matin : ${echecs.length} compte${echecs.length > 1 ? "s" : ""} en échec`,
      corps: echecs.map((e) => e.label).join(", "),
      url: "/tableau-de-bord",
    },
  ];
}

// Appelée à la fin de la synchro du matin (runDailySync).
export async function envoyerAlertesDuMatin(debutSynchro: Date, resultats: SyncResult[]): Promise<number> {
  const reglages = await lireReglagesAlertes();
  const maintenant = new Date();
  const alertes = [
    ...(reglages.plafonds ? await alertesDesPlafonds(maintenant) : []),
    ...(reglages.depenseInhabituelle ? await alertesDesDepenses(debutSynchro, Number(reglages.seuilDepense)) : []),
    ...(reglages.virementsRecus ? await alertesDesVirementsRecus(debutSynchro) : []),
    ...(reglages.consentements ? await alertesDesConsentements() : []),
    ...(reglages.synchroEchec ? alerteSynchro(resultats, maintenant) : []),
    ...(reglages.precaution ? await alerteDePrecaution(maintenant) : []),
  ];
  return envoyerAlertes(alertes);
}
