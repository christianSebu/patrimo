import { prisma } from "@/lib/db";

// Rapprochement bancaire côté l'appli de gestion locative (option 3 retenue avec Christian :
// l'appli de gestion locative consomme les transactions déjà synchronisées par Patrimo plutôt
// que de dupliquer une intégration DSP2). Ne renvoie que les comptes
// explicitement marqués `partageLocatis` — pas de détection automatique,
// même principe que "bien unique" côté Estima.
function isAuthorized(request: Request): boolean {
  const expected = process.env.EXPORT_API_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  return header.slice("Bearer ".length) === expected;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const since = searchParams.get("since");
  let sinceDate: Date | undefined;
  if (since) {
    sinceDate = new Date(since);
    if (Number.isNaN(sinceDate.getTime())) {
      return Response.json({ error: "Paramètre since invalide (format attendu : AAAA-MM-JJ)" }, { status: 400 });
    }
  }

  const transactions = await prisma.transaction.findMany({
    where: {
      account: { partageLocatis: true },
      // Remplacées (nouvel id) à chaque synchro : l'appli de gestion locative ne rattache que du définitif.
      enAttente: false,
      ...(sinceDate ? { bookingDate: { gte: sinceDate } } : {}),
    },
    select: {
      id: true,
      accountId: true,
      account: { select: { label: true } },
      bookingDate: true,
      valueDate: true,
      amount: true,
      currency: true,
      label: true,
      counterparty: true,
      isInternalTransfer: true,
    },
    orderBy: { bookingDate: "desc" },
  });

  return Response.json({
    transactions: transactions.map((t) => ({
      id: t.id,
      accountId: t.accountId,
      accountLabel: t.account.label,
      bookingDate: t.bookingDate,
      valueDate: t.valueDate,
      amount: Number(t.amount),
      currency: t.currency,
      label: t.label,
      counterparty: t.counterparty,
      isInternalTransfer: t.isInternalTransfer,
    })),
  });
}
