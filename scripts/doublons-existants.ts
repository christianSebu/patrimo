// Doublons de transactions déjà en base (même opération renvoyée par la banque
// sous deux libellés équivalents, avant la correction de la synchro).
// Usage : npm run doublons-existants              → liste seulement
//         npm run doublons-existants -- --supprimer → supprime (faire une sauvegarde de la base avant)
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { couplesDoublons } from "../src/lib/data/doublons";

async function main() {
  const supprimer = process.argv.includes("--supprimer");
  const lignes = await prisma.transaction.findMany({
    where: { externalId: null },
    select: { id: true, accountId: true, bookingDate: true, amount: true, label: true, categoryId: true, miseDeCote: true, account: { select: { label: true } } },
    orderBy: { bookingDate: "asc" },
  });
  const comptes = new Map(lignes.map((l) => [l.accountId, l.account.label]));
  const couples = couplesDoublons(lignes.map((l) => ({ ...l, amount: Number(l.amount) })));

  for (const { garder, retirer, categorieAReporter } of couples) {
    console.log(
      `${garder.bookingDate.toISOString().slice(0, 10)} · ${comptes.get(garder.accountId)} · ${garder.amount.toFixed(2)} €\n` +
        `   gardé  : ${garder.label}${garder.miseDeCote ? " (mise de côté)" : ""}\n` +
        `   retiré : ${retirer.label}${retirer.miseDeCote ? " (mise de côté)" : ""}${categorieAReporter ? " — catégorie reportée" : ""}`
    );
  }
  console.log(`\n${couples.length} doublon(s) trouvé(s).`);

  if (!supprimer) {
    if (couples.length) console.log("Rien n'a été modifié. Relancer avec --supprimer pour les retirer.");
    return;
  }
  await prisma.$transaction([
    ...couples
      .filter((c) => c.categorieAReporter)
      .map((c) => prisma.transaction.update({ where: { id: c.garder.id }, data: { categoryId: c.categorieAReporter } })),
    prisma.transaction.deleteMany({ where: { id: { in: couples.map((c) => c.retirer.id) } } }),
  ]);
  console.log(`${couples.length} doublon(s) supprimé(s).`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
